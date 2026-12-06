/** Route intent only. Credential values are parsed and retained by the account-entry controller. */
export function hasOpsAccountEntryIntent(location: Pick<Location, 'pathname' | 'search' | 'hash'>): boolean {
  if (location.pathname.replace(/\/$/, '') === '/reset-password') return true;
  const reserved = new Set(['code', 'type', 'access_token', 'refresh_token', 'token_hash', 'token', 'error', 'error_code', 'error_description', 'expires_in', 'expires_at', 'token_type', 'provider_token', 'provider_refresh_token']);
  const query = new URLSearchParams(location.search);
  const fragment = new URLSearchParams(location.hash.replace(/^#/, ''));
  // Manager pages never receive sign in links; their own ?type= (Reports) is not an auth key there (Dec 6, 2026).
  if (location.pathname.startsWith('/clean/ops/') && !location.hash && ![...query.keys()].some((key) => reserved.has(key.toLowerCase()) && key.toLowerCase() !== 'type')) return false;
  return [...query.keys(), ...fragment.keys()].some((key) => reserved.has(key.toLowerCase()));
}
