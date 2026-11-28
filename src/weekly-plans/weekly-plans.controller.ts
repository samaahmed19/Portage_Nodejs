import { Body, Controller, Get, Param, ParseUUIDPipe, Post } from '@nestjs/common';
import { ClientIp, CurrentUser, Roles } from '../common/auth/decorators';
import type { AuthUser } from '../common/auth/auth-user';
import { CreatePlanDto } from './weekly-plans.dto';
import { WeeklyPlansService } from './weekly-plans.service';

const Uuid = new ParseUUIDPipe();

@Controller()
export class WeeklyPlansController {
  constructor(private readonly plans: WeeklyPlansService) {}

  /** From the errors report: the selected failed activities become the child's weekly home plan. */
  @Post('assessments/:id/weekly-plans')
  @Roles('platform_owner', 'center_admin', 'specialist')
  create(@CurrentUser() u: AuthUser, @Param('id', Uuid) id: string, @Body() dto: CreatePlanDto, @ClientIp() ip?: string) {
    return this.plans.create(u, id, dto, ip);
  }

  /** The child's plans, newest first (the guardian sees them on the child account). */
  @Get('children/:id/weekly-plans')
  @Roles('platform_owner', 'center_admin', 'specialist', 'child')
  list(@CurrentUser() u: AuthUser, @Param('id', Uuid) childId: string) {
    return this.plans.listForChild(u, childId);
  }

  @Get('weekly-plans/:id')
  @Roles('platform_owner', 'center_admin', 'specialist', 'child')
  get(@CurrentUser() u: AuthUser, @Param('id', Uuid) id: string) {
    return this.plans.get(u, id);
  }
}
