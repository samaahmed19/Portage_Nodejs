import { Body, Controller, Get, HttpCode, Post, Query } from '@nestjs/common';
import { ArrayMaxSize, IsArray, IsIn, IsOptional, IsUUID } from 'class-validator';
import { CurrentUser } from '../common/auth/decorators';
import type { AuthUser } from '../common/auth/auth-user';
import { NotificationsService } from './notifications.service';

export class NotificationsQuery {
  @IsOptional() @IsIn(['true', 'false']) unread?: string;
}

export class MarkReadDto {
  /** Omit to mark every notification as read. */
  @IsOptional() @IsArray() @ArrayMaxSize(200) @IsUUID('all', { each: true }) ids?: string[];
}

@Controller('notifications')
export class NotificationsController {
  constructor(private readonly notifications: NotificationsService) {}

  /** Every signed-in account: its latest notifications and the unread count (the app polls this for the bell). */
  @Get()
  list(@CurrentUser() u: AuthUser, @Query() q: NotificationsQuery) {
    return this.notifications.mine(u, q.unread === 'true');
  }

  @Post('read')
  @HttpCode(200)
  read(@CurrentUser() u: AuthUser, @Body() dto: MarkReadDto) {
    return this.notifications.markRead(u, dto.ids);
  }
}
