import { Body, Controller, Get, HttpCode, Param, ParseUUIDPipe, Post, Put } from '@nestjs/common';
import { IsBoolean, IsIn, IsOptional, IsString, MaxLength } from 'class-validator';
import { ClientIp, CurrentUser, Roles } from '../common/auth/decorators';
import type { AuthUser } from '../common/auth/auth-user';
import { AssessmentsService } from './assessments.service';

const Uuid = new ParseUUIDPipe();

/** Feature 5: a center admin may start the next assessment before it is due, with a reason (audited). */
export class StartAssessmentDto {
  @IsOptional() @IsBoolean() override?: boolean;
  @IsOptional() @IsString() @MaxLength(500) reason?: string;
}

export class AnswerDto {
  /** "pass" = can do it, "fail" = cannot, null = undo the last answer. */
  @IsOptional() @IsIn(['pass', 'fail', null]) result: 'pass' | 'fail' | null;
}

@Controller()
@Roles('center_admin', 'specialist')
export class AssessmentsController {
  constructor(private readonly assessments: AssessmentsService) {}

  @Get('children/:id/assessments')
  list(@CurrentUser() u: AuthUser, @Param('id', Uuid) childId: string) {
    return this.assessments.listForChild(u, childId);
  }

  /** Starts a new assessment (409 ASSESSMENT_IN_PROGRESS with its id when one is open). */
  @Post('children/:id/assessments')
  start(@CurrentUser() u: AuthUser, @Param('id', Uuid) childId: string, @Body() dto: StartAssessmentDto, @ClientIp() ip?: string) {
    return this.assessments.start(u, childId, ip, { override: dto?.override, reason: dto?.reason });
  }

  @Get('assessments/:id')
  get(@CurrentUser() u: AuthUser, @Param('id', Uuid) id: string) {
    return this.assessments.get(u, id);
  }

  @Get('assessments/:id/domains/:domainId/items')
  items(@CurrentUser() u: AuthUser, @Param('id', Uuid) id: string, @Param('domainId') domainId: string) {
    return this.assessments.items(u, id, domainId);
  }

  @Put('assessments/:id/items/:itemId')
  answer(
    @CurrentUser() u: AuthUser,
    @Param('id', Uuid) id: string,
    @Param('itemId', Uuid) itemId: string,
    @Body() dto: AnswerDto,
    @ClientIp() ip?: string,
  ) {
    return this.assessments.answer(u, id, itemId, this.assessments.validateResult(dto.result ?? null), ip);
  }

  @Post('assessments/:id/finish')
  @HttpCode(200)
  finish(@CurrentUser() u: AuthUser, @Param('id', Uuid) id: string, @ClientIp() ip?: string) {
    return this.assessments.finish(u, id, ip);
  }

  @Post('assessments/:id/cancel')
  @HttpCode(204)
  async cancel(@CurrentUser() u: AuthUser, @Param('id', Uuid) id: string, @ClientIp() ip?: string): Promise<void> {
    await this.assessments.cancel(u, id, ip);
  }

  /** Activities the child could not do, grouped by domain (input of the errors report). */
  /** Phase 8: the specialist judges the child already succeeds at the stage being tested in this domain. */
  @Post('assessments/:id/domains/:domainId/skip-stage')
  @HttpCode(200)
  skipStage(@CurrentUser() u: AuthUser, @Param('id', Uuid) id: string, @Param('domainId') domainId: string, @ClientIp() ip?: string) {
    return this.assessments.skipStage(u, id, domainId, ip);
  }

  /** Phase 8: the child's progress by domain (acquired, needs practice, home marks). */
  @Get('children/:id/progress')
  progress(@CurrentUser() u: AuthUser, @Param('id', Uuid) id: string) {
    return this.assessments.progress(u, id);
  }

  @Get('assessments/:id/errors')
  errors(@CurrentUser() u: AuthUser, @Param('id', Uuid) id: string) {
    return this.assessments.errors(u, id);
  }
}
