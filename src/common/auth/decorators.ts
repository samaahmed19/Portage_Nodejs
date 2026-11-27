import { createParamDecorator, ExecutionContext, SetMetadata } from '@nestjs/common';
import type { AuthUser, Role } from './auth-user';

export const IS_PUBLIC = 'portage:isPublic';
export const ROLES = 'portage:roles';
export const ADMIN_ONLY = 'portage:adminOnly';

/** The route needs no sign-in. */
export const Public = () => SetMetadata(IS_PUBLIC, true);

/** Only these roles may call the route (checked after sign-in). */
export const Roles = (...roles: Role[]) => SetMetadata(ROLES, roles);

/** Center admins (center_admin, or a specialist granted admin) and the platform owner only. */
export const CenterAdminOnly = () => SetMetadata(ADMIN_ONLY, true);

export const CurrentUser = createParamDecorator((_data: unknown, ctx: ExecutionContext): AuthUser => {
  return ctx.switchToHttp().getRequest().user as AuthUser;
});

/** Client IP (respects TRUST_PROXY through Express's req.ip). */
export const ClientIp = createParamDecorator((_data: unknown, ctx: ExecutionContext): string | undefined => {
  return ctx.switchToHttp().getRequest().ip;
});
