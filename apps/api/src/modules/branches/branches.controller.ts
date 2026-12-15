import {
  type Actor,
  createBranch,
  listBranches,
  type RequestMeta,
  updateBranch,
} from '@futuretech/backend-core';
import {
  type CreateBranchInput,
  createBranchSchema,
  type PageQuery,
  pageQuerySchema,
  type UpdateBranchInput,
  updateBranchSchema,
} from '@futuretech/contracts';
import {
  Body,
  Controller,
  Get,
  Inject,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Require } from '../../common/access.decorators.js';
import { CurrentActor, Meta } from '../../common/request-context.js';
import { ApiZodBody, ZodPipe } from '../../common/zod.js';
import { Dependencies } from '../../infra/dependencies.js';

@ApiTags('branches')
@Controller('branches')
export class BranchesController {
  constructor(@Inject(Dependencies) private readonly dependencies: Dependencies) {}

  @Get()
  @Require('branches:read')
  list(@CurrentActor() actor: Actor, @Query(new ZodPipe(pageQuerySchema)) query: PageQuery) {
    return listBranches(this.dependencies.identity, actor, query);
  }

  @Post()
  @Require('branches:manage')
  @ApiZodBody(createBranchSchema)
  create(
    @CurrentActor() actor: Actor,
    @Body(new ZodPipe(createBranchSchema)) body: CreateBranchInput,
    @Meta() meta: RequestMeta,
  ) {
    return createBranch(this.dependencies.identity, actor, body, meta);
  }

  @Patch(':id')
  @Require('branches:manage')
  @ApiZodBody(updateBranchSchema)
  update(
    @CurrentActor() actor: Actor,
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodPipe(updateBranchSchema)) body: UpdateBranchInput,
    @Meta() meta: RequestMeta,
  ) {
    return updateBranch(this.dependencies.identity, actor, id, body, meta);
  }
}
