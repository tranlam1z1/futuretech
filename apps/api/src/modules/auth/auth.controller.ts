import {
  type Actor,
  type ApiEnv,
  changePassword,
  confirmMfa,
  DomainError,
  enrollMfa,
  login,
  logout,
  normalizeIdentifier,
  permissionsOf,
  recordAudit,
  type RequestMeta,
  type SignIn,
  signInWithCode,
  verifyMfa,
} from '@futuretech/backend-core';
import {
  type ChangePasswordInput,
  changePasswordSchema,
  type LoginInput,
  loginSchema,
  type Me,
  type MfaCodeInput,
  mfaCodeSchema,
  type StudentSignInInput,
  studentSignInSchema,
} from '@futuretech/contracts';
import { Body, Controller, Get, HttpCode, Inject, Post, Res } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import QRCode from 'qrcode';
import { Authenticated, Public } from '../../common/access.decorators.js';
import { clearSessionCookie, setSessionCookie } from '../../common/cookie.js';
import { RateLimiter } from '../../common/rate-limit.js';
import { CurrentActor, Meta } from '../../common/request-context.js';
import { ApiZodBody, ZodPipe } from '../../common/zod.js';
import { ENV } from '../../env.token.js';
import { Dependencies } from '../../infra/dependencies.js';

const WINDOW_SECONDS = 15 * 60;
const PER_IDENTIFIER_AND_IP = 5;
const PER_IDENTIFIER = 20;
const DAY_SECONDS = 24 * 60 * 60;
const MFA_PER_DAY = 20;
const CODES_PER_IP = 20;

type Limit = [key: string, limit: number, windowSeconds?: number];

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(
    @Inject(Dependencies) private readonly dependencies: Dependencies,
    @Inject(RateLimiter) private readonly limiter: RateLimiter,
    @Inject(ENV) private readonly env: ApiEnv,
  ) {}

  private signedIn(res: Response, result: SignIn) {
    setSessionCookie(res, this.env, result);
    return { nextStep: result.step };
  }

  /** Counts the attempt first; a success clears the counters. */
  private async guarded<T>(
    scope: string,
    meta: RequestMeta,
    keys: Limit[],
    attempt: () => Promise<T>,
  ): Promise<T> {
    const refused = () =>
      recordAudit(this.dependencies.prisma, meta, {
        action: 'auth.rate_limited',
        objectType: 'rate_limit',
        data: { scope },
      });
    for (const [key, limit, windowSeconds = WINDOW_SECONDS] of keys) {
      await this.limiter.hit(key, limit, windowSeconds, refused);
    }
    const result = await attempt();
    await this.limiter.reset(...keys.map(([key]) => key));
    return result;
  }

  @Post('login')
  @Public()
  @HttpCode(200)
  @ApiZodBody(loginSchema)
  async login(
    @Body(new ZodPipe(loginSchema)) body: LoginInput,
    @Meta() meta: RequestMeta,
    @Res({ passthrough: true }) res: Response,
  ) {
    const identifier = normalizeIdentifier(body.identifier);
    const who = identifier ? Object.values(identifier)[0] : 'invalid';
    const result = await this.guarded(
      'login',
      meta,
      [
        [`login:${who}:${meta.ip}`, PER_IDENTIFIER_AND_IP],
        [`login:${who}`, PER_IDENTIFIER],
      ],
      () => login(this.dependencies.identity, body, meta),
    );
    return this.signedIn(res, result);
  }

  @Post('student')
  @Public()
  @HttpCode(200)
  @ApiZodBody(studentSignInSchema)
  async student(
    @Body(new ZodPipe(studentSignInSchema)) body: StudentSignInInput,
    @Meta() meta: RequestMeta,
    @Res({ passthrough: true }) res: Response,
  ) {
    // Per address only: a guess does not name an account.
    const session = await this.guarded('student', meta, [[`code:${meta.ip}`, CODES_PER_IP]], () =>
      signInWithCode(this.dependencies.identity, body.code, meta),
    );
    return this.signedIn(res, { ...session, step: null });
  }

  @Get('me')
  @Authenticated({ pending: ['MFA_VERIFY', 'PASSWORD_CHANGE', 'MFA_ENROLL'] })
  me(@CurrentActor() actor: Actor): Me {
    return {
      id: actor.userId,
      name: actor.name,
      roles: actor.grants,
      // Nothing is usable while a sign-in step is pending.
      permissions: actor.step ? [] : permissionsOf(actor.grants),
      nextStep: actor.step,
    };
  }

  @Post('logout')
  @Authenticated({ pending: ['MFA_VERIFY', 'PASSWORD_CHANGE', 'MFA_ENROLL'] })
  @HttpCode(204)
  async logout(
    @CurrentActor() actor: Actor,
    @Meta() meta: RequestMeta,
    @Res({ passthrough: true }) res: Response,
  ): Promise<void> {
    await logout(this.dependencies.identity, actor, meta);
    clearSessionCookie(res, this.env);
  }

  @Post('password')
  @Authenticated({ pending: ['PASSWORD_CHANGE'] })
  @HttpCode(200)
  @ApiZodBody(changePasswordSchema)
  async password(
    @CurrentActor() actor: Actor,
    @Body(new ZodPipe(changePasswordSchema)) body: ChangePasswordInput,
    @Meta() meta: RequestMeta,
    @Res({ passthrough: true }) res: Response,
  ) {
    const result = await this.guarded(
      'password',
      meta,
      [[`password:${actor.userId}`, PER_IDENTIFIER_AND_IP]],
      () => changePassword(this.dependencies.identity, actor, body, meta),
    );
    return this.signedIn(res, result);
  }

  @Post('mfa/verify')
  @Authenticated({ pending: ['MFA_VERIFY'] })
  @HttpCode(200)
  @ApiZodBody(mfaCodeSchema)
  async verify(
    @CurrentActor() actor: Actor,
    @Body(new ZodPipe(mfaCodeSchema)) body: MfaCodeInput,
    @Meta() meta: RequestMeta,
    @Res({ passthrough: true }) res: Response,
  ) {
    if (actor.step !== 'MFA_VERIFY') this.wrongStep();
    const result = await this.guarded('mfa', meta, this.mfaLimits(actor), () =>
      verifyMfa(this.dependencies.identity, actor, body.code, meta),
    );
    return this.signedIn(res, result);
  }

  @Post('mfa/enroll')
  @Authenticated({ pending: ['MFA_ENROLL'] })
  @HttpCode(200)
  async enroll(@CurrentActor() actor: Actor, @Meta() meta: RequestMeta) {
    if (actor.step !== 'MFA_ENROLL') this.wrongStep();
    const enrollment = await enrollMfa(this.dependencies.identity, actor, meta);
    return { ...enrollment, qrDataUrl: await QRCode.toDataURL(enrollment.otpauthUrl) };
  }

  @Post('mfa/confirm')
  @Authenticated({ pending: ['MFA_ENROLL'] })
  @HttpCode(200)
  @ApiZodBody(mfaCodeSchema)
  async confirm(
    @CurrentActor() actor: Actor,
    @Body(new ZodPipe(mfaCodeSchema)) body: MfaCodeInput,
    @Meta() meta: RequestMeta,
    @Res({ passthrough: true }) res: Response,
  ) {
    if (actor.step !== 'MFA_ENROLL') this.wrongStep();
    const result = await this.guarded('mfa', meta, this.mfaLimits(actor), () =>
      confirmMfa(this.dependencies.identity, actor, body.code, meta),
    );
    return { ...this.signedIn(res, result), recoveryCodes: result.recoveryCodes };
  }

  private mfaLimits(actor: Actor): Limit[] {
    return [
      [`mfa:${actor.userId}`, PER_IDENTIFIER_AND_IP],
      [`mfa-day:${actor.userId}`, MFA_PER_DAY, DAY_SECONDS],
    ];
  }

  private wrongStep(): never {
    throw new DomainError('forbidden', 'FORBIDDEN', 'Bạn không có quyền thực hiện thao tác này');
  }
}
