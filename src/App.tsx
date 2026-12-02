import React, { useCallback, useEffect, useState } from 'react';
import type { LegacySecret } from '@shared/types';
import { AdminPanel } from './components/AdminPanel';
import { Footer } from './components/Footer';
import { ParticipantReveal } from './components/ParticipantReveal';
import { PrivacyPolicy } from './components/PrivacyPolicy';
import { SeoContent } from './components/SeoContent';
import { decodeLegacySecret } from './utils/legacySecret';

type AppRoute =
  | { kind: 'home' }
  | { kind: 'organizer'; token: string }
  | { kind: 'participant'; token: string }
  | { kind: 'legacy'; data: LegacySecret }
  | { kind: 'privacy' };

const HASH_TOKEN_PATTERN = /^[A-Za-z0-9_-]{20,64}$/;

function parseHashRoute(hash: string): { route: AppRoute; invalidLegacy: boolean } {
  const normalized = hash.replace(/^#/, '');

  if (normalized === '/privacidade' || normalized === 'privacidade') {
    return { route: { kind: 'privacy' }, invalidLegacy: false };
  }

  const revealMatch = normalized.match(/^\/?r\/([^/?#]+)/);
  if (revealMatch?.[1]) {
    const token = decodeURIComponent(revealMatch[1]);
    if (HASH_TOKEN_PATTERN.test(token)) {
      return { route: { kind: 'participant', token }, invalidLegacy: false };
    }
    return { route: { kind: 'home' }, invalidLegacy: true };
  }

  const organizerMatch = normalized.match(/^\/?o\/([^/?#]+)/);
  if (organizerMatch?.[1]) {
    const token = decodeURIComponent(organizerMatch[1]);
    if (HASH_TOKEN_PATTERN.test(token)) {
      return { route: { kind: 'organizer', token }, invalidLegacy: false };
    }
    return { route: { kind: 'home' }, invalidLegacy: true };
  }

  const queryIndex = normalized.indexOf('?');
  if (queryIndex !== -1) {
    const params = new URLSearchParams(normalized.slice(queryIndex + 1));
    const legacyParam = params.get('secret');
    if (legacyParam !== null) {
      const decoded = decodeLegacySecret(legacyParam);
      if (decoded) {
        return { route: { kind: 'legacy', data: decoded }, invalidLegacy: false };
      }
      return { route: { kind: 'home' }, invalidLegacy: true };
    }
  }

  return { route: { kind: 'home' }, invalidLegacy: false };
}

export const App: React.FC = () => {
  const [route, setRoute] = useState<AppRoute>({ kind: 'home' });
  const [invalidNotice, setInvalidNotice] = useState<string | null>(null);

  const syncFromHash = useCallback(() => {
    const { route: parsed, invalidLegacy } = parseHashRoute(window.location.hash);
    setRoute(parsed);
    if (invalidLegacy) {
      setInvalidNotice(
        'O link acessado está inválido ou incompleto. Peça ao organizador para reenviar o endereço.'
      );
      if (window.location.hash) {
        window.history.replaceState(null, '', window.location.pathname + window.location.search);
      }
    }
  }, []);

  useEffect(() => {
    syncFromHash();
    window.addEventListener('hashchange', syncFromHash);
    return () => window.removeEventListener('hashchange', syncFromHash);
  }, [syncFromHash]);

  const navigateHome = useCallback(() => {
    setInvalidNotice(null);
    if (window.location.hash) {
      window.location.hash = '';
    } else {
      setRoute({ kind: 'home' });
    }
  }, []);

  const openPrivacy = useCallback(() => {
    window.location.hash = '/privacidade';
  }, []);

  return (
    <div className="min-h-screen font-sans flex flex-col items-center px-3.5 py-6 sm:px-6 sm:py-10">
      <main className="w-full max-w-2xl flex-1 flex flex-col items-center justify-center">
        {route.kind === 'privacy' && <PrivacyPolicy onBack={navigateHome} />}

        {(route.kind === 'home' || route.kind === 'organizer') && (
          <>
            <AdminPanel
              recoveryTokenFromHash={route.kind === 'organizer' ? route.token : null}
              initialNotice={invalidNotice}
              onClearInitialNotice={() => setInvalidNotice(null)}
              onOpenPrivacy={openPrivacy}
              onNavigateHome={navigateHome}
            />
            {route.kind === 'home' && <SeoContent />}
          </>
        )}

        {route.kind === 'participant' && (
          <ParticipantReveal mode="v3" token={route.token} onStartNewDraw={navigateHome} />
        )}

        {route.kind === 'legacy' && (
          <ParticipantReveal mode="legacy" legacyData={route.data} onStartNewDraw={navigateHome} />
        )}
      </main>

      <Footer onOpenPrivacy={openPrivacy} />
    </div>
  );
};

export default App;
