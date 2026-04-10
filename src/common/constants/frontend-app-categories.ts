/**
 * Allowed values must stay aligned with gateway `FRONTEND_APP_CATEGORIES`.
 */
export const FRONTEND_APP_CATEGORY_VALUES = [
  'consumer_web',
  'business_portal',
  'admin_console',
  'partner_portal',
  'mobile_shell',
] as const;

export type FrontendAppCategoryValue =
  (typeof FRONTEND_APP_CATEGORY_VALUES)[number];

const ALLOWED = new Set<string>(FRONTEND_APP_CATEGORY_VALUES);

/** Returns a normalized category or undefined if missing / unknown. */
export function normalizeFrontendAppCategory(
  raw?: string,
): FrontendAppCategoryValue | undefined {
  if (raw === undefined || raw === null) {
    return undefined;
  }
  const trimmed = raw.trim();
  if (!trimmed || !ALLOWED.has(trimmed)) {
    return undefined;
  }
  return trimmed as FrontendAppCategoryValue;
}
