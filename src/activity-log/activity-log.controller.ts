import { Controller, Get, Param, ParseUUIDPipe, Query } from '@nestjs/common';
import { IsDateString, IsOptional, IsString, IsUUID, Matches, MaxLength } from 'class-validator';
import { CurrentUser, Roles } from '../common/auth/decorators';
import type { AuthUser } from '../common/auth/auth-user';
import { ActivityLogService } from './activity-log.service';

const Uuid = new ParseUUIDPipe();

export class ActivityQuery {
  @IsOptional() @IsUUID() centerId?: string;
  @IsOptional() @IsUUID() actorId?: string;
  /** A prefix such as "assessment." or "auth.login". */
  @IsOptional() @IsString() @MaxLength(60) @Matches(/^[a-z_.]+$/) action?: string;
  @IsOptional() @IsDateString({ strict: true }) from?: string;
  @IsOptional() @IsDateString({ strict: true }) to?: string;
  @IsOptional() @IsDateString() before?: string;
}

export class HistoryQuery {
  @IsOptional() @IsDateString() before?: string;
}

@Controller()
export class ActivityLogController {
  constructor(private readonly log: ActivityLogService) {}

  /** Center admins (their center) and the platform owner: who did what, when. */
  @Get('activity-log')
  @Roles('platform_owner', 'center_admin', 'specialist')
  list(@CurrentUser() u: AuthUser, @Query() q: ActivityQuery) {
    return this.log.list(u, q);
  }

  /** The child's history (account, assessments, plans, sessions) for staff who manage the child. */
  @Get('children/:id/history')
  @Roles('platform_owner', 'center_admin', 'specialist')
  history(@CurrentUser() u: AuthUser, @Param('id', Uuid) id: string, @Query() q: HistoryQuery) {
    return this.log.childHistory(u, id, q.before);
  }
}
