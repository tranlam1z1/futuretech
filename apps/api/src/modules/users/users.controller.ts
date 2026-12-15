import {
  type Actor,
  createUser,
  getUser,
  listUsers,
  type RequestMeta,
  resetMfa,
  resetPassword,
  setDisabled,
  setRoles,
  updateUser,
} from '@futuretech/backend-core';
import {
  type CreateUserInput,
  createUserSchema,
  type PageQuery,
  pageQuerySchema,
  type SetRolesInput,
  setRolesSchema,
  type UpdateUserInput,
  updateUserSchema,
} from '@futuretech/contracts';
import {
  Body,
  Controller,
  Get,
  HttpCode,
  Inject,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Require } from '../../common/access.decorators.js';
import { CurrentActor, Meta } from '../../common/request-context.js';
import { ApiZodBody, ZodPipe } from '../../common/zod.js';
import { Dependencies } from '../../infra/dependencies.js';

@ApiTags('users')
@Controller('users')
export class UsersController {
  constructor(@Inject(Dependencies) private readonly dependencies: Dependencies) {}

  private get ctx() {
    return this.dependencies.identity;
  }

  @Get()
  @Require('users:read')
  list(@CurrentActor() actor: Actor, @Query(new ZodPipe(pageQuerySchema)) query: PageQuery) {
    return listUsers(this.ctx, actor, query);
  }

  @Get(':id')
  @Require('users:read')
  get(@CurrentActor() actor: Actor, @Param('id', ParseUUIDPipe) id: string) {
    return getUser(this.ctx, actor, id);
  }

  @Post()
  @Require('users:manage')
  @ApiZodBody(createUserSchema)
  create(
    @CurrentActor() actor: Actor,
    @Body(new ZodPipe(createUserSchema)) body: CreateUserInput,
    @Meta() meta: RequestMeta,
  ) {
    return createUser(this.ctx, actor.userId, body, meta);
  }

  @Patch(':id')
  @Require('users:manage')
  @ApiZodBody(updateUserSchema)
  update(
    @CurrentActor() actor: Actor,
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodPipe(updateUserSchema)) body: UpdateUserInput,
    @Meta() meta: RequestMeta,
  ) {
    return updateUser(this.ctx, actor, id, body, meta);
  }

  @Put(':id/roles')
  @Require('users:manage')
  @ApiZodBody(setRolesSchema)
  roles(
    @CurrentActor() actor: Actor,
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodPipe(setRolesSchema)) body: SetRolesInput,
    @Meta() meta: RequestMeta,
  ) {
    return setRoles(this.ctx, actor, id, body, meta);
  }

  @Post(':id/disable')
  @Require('users:manage')
  @HttpCode(200)
  disable(
    @CurrentActor() actor: Actor,
    @Param('id', ParseUUIDPipe) id: string,
    @Meta() meta: RequestMeta,
  ) {
    return setDisabled(this.ctx, actor, id, true, meta);
  }

  @Post(':id/enable')
  @Require('users:manage')
  @HttpCode(200)
  enable(
    @CurrentActor() actor: Actor,
    @Param('id', ParseUUIDPipe) id: string,
    @Meta() meta: RequestMeta,
  ) {
    return setDisabled(this.ctx, actor, id, false, meta);
  }

  @Post(':id/reset-password')
  @Require('users:manage')
  @HttpCode(200)
  resetPassword(
    @CurrentActor() actor: Actor,
    @Param('id', ParseUUIDPipe) id: string,
    @Meta() meta: RequestMeta,
  ) {
    return resetPassword(this.ctx, actor, id, meta);
  }

  @Post(':id/reset-mfa')
  @Require('users:manage')
  @HttpCode(204)
  resetMfa(
    @CurrentActor() actor: Actor,
    @Param('id', ParseUUIDPipe) id: string,
    @Meta() meta: RequestMeta,
  ) {
    return resetMfa(this.ctx, actor, id, meta);
  }
}
