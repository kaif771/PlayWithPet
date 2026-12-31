export const ACCOUNT_DELETION_CONFIRMATION_WORD = 'DELETE';
const RECENT_LOGIN_THRESHOLD_MS = 4 * 60 * 1000;

export function isAccountDeletionPhraseValid(input: string): boolean {
  return input.trim().toUpperCase() === ACCOUNT_DELETION_CONFIRMATION_WORD;
}

export function requiresProactiveReauth(
  lastSignInTime?: string | null,
  nowMs = Date.now()
): boolean {
  if (!lastSignInTime) return true;
  const parsedMs = Date.parse(lastSignInTime);
  if (!Number.isFinite(parsedMs)) return true;
  return nowMs - parsedMs > RECENT_LOGIN_THRESHOLD_MS;
}
