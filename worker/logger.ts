/**
 * Sanitized logger: NEVER logs participant names, draw results, tokens,
 * secrets, IPs, or raw request payloads.
 */
export function logSafeError(route: string, code: string, status: number): void {
  console.error(
    JSON.stringify({
      level: 'error',
      route,
      code,
      status,
      ts: new Date().toISOString(),
    })
  );
}
