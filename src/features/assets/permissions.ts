import { isAdminUser, isHrUser, type HrmsUser } from '../auth/auth';

/**
 * The single place that decides who may manage company assets
 * (add / edit / assign / return / delete, maintenance logs, CSV import).
 * HR and Admin users can. Everyone else can only see their own assets.
 *
 * Plain TypeScript on purpose (no React), so the store can use it too.
 */
export function canManageAssets(user: Pick<HrmsUser, 'role'> | null | undefined): boolean {
  return isHrUser(user) || isAdminUser(user);
}