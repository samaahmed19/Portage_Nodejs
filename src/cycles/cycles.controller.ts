import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Post, Put, Query } from '@nestjs/common';
import { ClientIp, CurrentUser, Roles } from '../common/auth/decorators';
import type { AuthUser } from '../common/auth/auth-user';
import { DashboardLayoutDto, GenerateSessionsDto, ScopeQueryDto, SessionsQueryDto, UpdateSessionDto } from './cycles.dto';
import { CyclesService } from './cycles.service';

const Uuid = new ParseUUIDPipe();

/** Feature 5: the two-month cycle, weekly sessions and the dashboard. */
@Controller()
export class CyclesController {
  constructor(private readonly cycles: CyclesService) {}

  /** The child's cycle (week n of 8, next assessment, sessions), the start lock and the progress across assessments. */
  @Get('children/:id/cycle')
  @Roles('platform_owner', 'center_admin', 'specialist', 'child')
  cycle(@CurrentUser() u: AuthUser, @Param('id', Uuid) childId: string) {
    return this.cycles.childCycle(u, childId);
  }

  /** Sessions between two days (calendar), for the actor's children / center. */
  @Get('sessions')
  @Roles('platform_owner', 'center_admin', 'specialist')
  sessions(@CurrentUser() u: AuthUser, @Query() q: SessionsQueryDto) {
    return this.cycles.listSessions(u, q);
  }

  /** Mark done / missed / cancelled, move (optionally with the following sessions), notes. */
  @Patch('sessions/:id')
  @Roles('platform_owner', 'center_admin', 'specialist')
  update(@CurrentUser() u: AuthUser, @Param('id', Uuid) id: string, @Body() dto: UpdateSessionDto, @ClientIp() ip?: string) {
    return this.cycles.updateSession(u, id, dto, ip);
  }

  /** Creates the sessions of a finished assessment's cycle when it has none (assessments finished before Feature 5). */
  @Post('assessments/:id/sessions')
  @Roles('platform_owner', 'center_admin', 'specialist')
  generate(@CurrentUser() u: AuthUser, @Param('id', Uuid) id: string, @Body() dto: GenerateSessionsDto, @ClientIp() ip?: string) {
    return this.cycles.generate(u, id, dto.firstAt, ip);
  }

  @Get('dashboard')
  @Roles('platform_owner', 'center_admin', 'specialist')
  dashboard(@CurrentUser() u: AuthUser, @Query() q: ScopeQueryDto) {
    return this.cycles.dashboard(u, q);
  }

  /** The account's own dashboard arrangement (card order, hidden cards). */
  @Put('dashboard/layout')
  @Roles('platform_owner', 'center_admin', 'specialist')
  layout(@CurrentUser() u: AuthUser, @Body() dto: DashboardLayoutDto) {
    return this.cycles.saveLayout(u, dto);
  }
}
