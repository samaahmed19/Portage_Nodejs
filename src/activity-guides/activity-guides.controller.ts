import { Body, Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Post, Put, Query } from '@nestjs/common';
import { ClientIp, CurrentUser, Roles } from '../common/auth/decorators';
import type { AuthUser } from '../common/auth/auth-user';
import { ActivityGuidesService } from './activity-guides.service';
import { ApproveGuideDto, GenerateGuidesDto, ListGuidesQuery } from './activity-guides.dto';

const Uuid = new ParseUUIDPipe();

/** Phase 9b: AI-written "how to practise" guides for the activities from birth to three years. */
@Controller('activity-guides')
export class ActivityGuidesController {
  constructor(private readonly guides: ActivityGuidesService) {}

  /** Center staff: every activity from birth to three years with its guide and this center's approval. */
  @Get()
  @Roles('center_admin', 'specialist')
  list(@CurrentUser() u: AuthUser, @Query() q: ListGuidesQuery) {
    return this.guides.list(u, q.domainId);
  }

  /** The latest background run (progress). */
  @Get('job')
  @Roles('platform_owner', 'center_admin', 'specialist')
  job(@CurrentUser() u: AuthUser) {
    return this.guides.job(u);
  }

  /** Starts writing the missing guides in the background (center admins and the platform owner). */
  @Post('generate')
  @HttpCode(202)
  @Roles('platform_owner', 'center_admin', 'specialist')
  generate(@CurrentUser() u: AuthUser, @Body() dto: GenerateGuidesDto, @ClientIp() ip?: string) {
    return this.guides.startJob(u, dto, ip);
  }

  @Post('job/stop')
  @HttpCode(200)
  @Roles('platform_owner', 'center_admin', 'specialist')
  stop(@CurrentUser() u: AuthUser) {
    return this.guides.stopJob(u);
  }

  /** Rewrites one activity's guide now. */
  @Post('activities/:activityId/regenerate')
  @Roles('center_admin', 'specialist')
  regenerate(@CurrentUser() u: AuthUser, @Param('activityId', Uuid) id: string, @ClientIp() ip?: string) {
    return this.guides.regenerate(u, id, ip);
  }

  /** The center approves the guide (optionally edited) for its families. */
  @Put(':id/approval')
  @Roles('center_admin', 'specialist')
  approve(@CurrentUser() u: AuthUser, @Param('id', Uuid) id: string, @Body() dto: ApproveGuideDto, @ClientIp() ip?: string) {
    return this.guides.approve(u, id, dto.content, ip);
  }

  @Delete(':id/approval')
  @HttpCode(204)
  @Roles('center_admin', 'specialist')
  async withdraw(@CurrentUser() u: AuthUser, @Param('id', Uuid) id: string, @ClientIp() ip?: string) {
    await this.guides.withdraw(u, id, ip);
  }
}
