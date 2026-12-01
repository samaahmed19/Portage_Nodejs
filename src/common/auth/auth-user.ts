export type Role = 'platform_owner' | 'center_admin' | 'specialist' | 'child';

/** The signed-in account, reloaded from the database on every request (never trusted from the token). */
export interface AuthUser {
  id: string;
  sessionId: string;
  centerId: string | null;
  role: Role;
  isAdmin: boolean;
  isMainAdmin: boolean;
  isHidden: boolean;
  /** Read-only explorer of the showcase center. */
  isGuest: boolean;
  username: string;
  displayName: string;
  locale: 'ar' | 'en';
}

export const isPlatform = (u: AuthUser) => u.role === 'platform_owner';

/** Center admin rights: the center_admin role or a specialist who was granted admin. */
export const isCenterAdmin = (u: AuthUser) => u.role === 'center_admin' || (u.role === 'specialist' && u.isAdmin);

export const isStaff = (u: AuthUser) => u.role === 'center_admin' || u.role === 'specialist';

/** Minimal child shape needed for access checks. */
export interface ChildRef {
  userId: string;
  centerId: string;
  specialistId: string;
}

/** Who may SEE a child: the child account itself, its specialist, admins of its center, the platform. */
export function canSeeChild(u: AuthUser, c: ChildRef): boolean {
  // Phase 8: the platform owner runs centers and accounts, never children's clinical records.
  if (isPlatform(u)) return false;
  if (u.centerId !== c.centerId) return false;
  return u.id === c.userId || u.id === c.specialistId || isCenterAdmin(u);
}

/** Who may MANAGE a child (reset password, edit profile, devices): its specialist, center admins, platform. */
export function canManageChild(u: AuthUser, c: ChildRef): boolean {
  if (isPlatform(u)) return false;
  if (u.centerId !== c.centerId) return false;
  return u.id === c.specialistId || isCenterAdmin(u);
}
