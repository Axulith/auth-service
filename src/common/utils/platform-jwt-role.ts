import type { UserRole } from '@prisma/client';

/** Lowercase strings align with `@Roles('admin')` and similar guards on the gateway. */
export function platformUserRoleToJwtClaim(role: UserRole): string {
  return role.toLowerCase();
}
