import type { LegacySecret, StaticRevealData } from '@shared/types';
import { decodeLegacySecret } from './legacySecret';
import { decodeStaticRevealPayload } from './staticLink';

export type AppRoute =
  | { kind: 'home' }
  | { kind: 'participant'; data: StaticRevealData }
  | { kind: 'legacy'; data: LegacySecret }
  | { kind: 'privacy' }
  | { kind: 'gifts' };

function isGiftPathname(pathname: string): boolean {
  const clean = pathname.replace(/\/+$/, '') || '/';
  return clean === '/presentes';
}

export function parseAppRoute(
  pathname: string,
  hash: string
): { route: AppRoute; invalidLink: boolean } {
  const normalizedHash = hash.replace(/^#/, '');
  const hashPathOnly = normalizedHash.split('?')[0] ?? '';

  // Links privados permanecem exclusivamente no fragmento '#' (nunca trafegam no pathname)
  const revealMatch = normalizedHash.match(/^\/?r\/([^/?#]+)/);
  if (revealMatch?.[1]) {
    try {
      const payload = decodeURIComponent(revealMatch[1]);
      const decoded = decodeStaticRevealPayload(payload);
      if (decoded) {
        return { route: { kind: 'participant', data: decoded }, invalidLink: false };
      }
    } catch {
      // Malformed URI sequence handled below
    }
    return { route: { kind: 'home' }, invalidLink: true };
  }

  const queryIndex = normalizedHash.indexOf('?');
  if (queryIndex !== -1) {
    const params = new URLSearchParams(normalizedHash.slice(queryIndex + 1));
    const legacyParam = params.get('secret');
    if (legacyParam !== null) {
      const decoded = decodeLegacySecret(legacyParam);
      if (decoded) {
        return { route: { kind: 'legacy', data: decoded }, invalidLink: false };
      }
      return { route: { kind: 'home' }, invalidLink: true };
    }
  }

  if (hashPathOnly === '/privacidade' || hashPathOnly === 'privacidade') {
    return { route: { kind: 'privacy' }, invalidLink: false };
  }

  if (
    hashPathOnly === '/presentes' ||
    hashPathOnly === 'presentes' ||
    isGiftPathname(pathname)
  ) {
    return { route: { kind: 'gifts' }, invalidLink: false };
  }

  return { route: { kind: 'home' }, invalidLink: false };
}
