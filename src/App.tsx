import React, { useCallback, useEffect, useState } from 'react';
import type { LegacySecret, StaticRevealData } from '@shared/types';
import { AdminPanel } from './components/AdminPanel';
import { Footer } from './components/Footer';
import { ParticipantReveal } from './components/ParticipantReveal';
import { PrivacyPolicy } from './components/PrivacyPolicy';
import { SeoContent } from './components/SeoContent';
import { decodeLegacySecret } from './utils/legacySecret';
import { decodeStaticRevealPayload } from './utils/staticLink';

type AppRoute =
  | { kind: 'home' }
  | { kind: 'participant'; data: StaticRevealData }
  | { kind: 'legacy'; data: LegacySecret }
  | { kind: 'privacy' };

function parseHashRoute(hash: string): { route: AppRoute; invalidLink: boolean } {
  const normalized = hash.replace(/^#/, '');

  if (normalized === '/privacidade' || normalized === 'privacidade') {
    return { route: { kind: 'privacy' }, invalidLink: false };
  }

  const revealMatch = normalized.match(/^\/?r\/([^/?#]+)/);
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

  const queryIndex = normalized.indexOf('?');
  if (queryIndex !== -1) {
    const params = new URLSearchParams(normalized.slice(queryIndex + 1));
    const legacyParam = params.get('secret');
    if (legacyParam !== null) {
      const decoded = decodeLegacySecret(legacyParam);
      if (decoded) {
        return { route: { kind: 'legacy', data: decoded }, invalidLink: false };
      }
      return { route: { kind: 'home' }, invalidLink: true };
    }
  }

  return { route: { kind: 'home' }, invalidLink: false };
}

export const App: React.FC = () => {
  const [route, setRoute] = useState<AppRoute>({ kind: 'home' });
  const [invalidNotice, setInvalidNotice] = useState<string | null>(null);
  const [hasActiveDraw, setHasActiveDraw] = useState(false);

  const syncFromHash = useCallback(() => {
    const { route: parsed, invalidLink } = parseHashRoute(window.location.hash);
    setRoute(parsed);
    if (invalidLink) {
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
      <main
        className={`w-full flex-1 flex flex-col items-center justify-center ${
          route.kind === 'home' && hasActiveDraw ? 'max-w-2xl lg:max-w-[940px]' : 'max-w-2xl'
        }`}
      >
        {route.kind === 'privacy' && <PrivacyPolicy onBack={navigateHome} />}

        {route.kind === 'home' && (
          <>
            <AdminPanel
              initialNotice={invalidNotice}
              onClearInitialNotice={() => setInvalidNotice(null)}
              onOpenPrivacy={openPrivacy}
              onNavigateHome={navigateHome}
              onActiveDrawChange={setHasActiveDraw}
            />
            {!hasActiveDraw && <SeoContent />}
          </>
        )}

        {route.kind === 'participant' && (
          <ParticipantReveal mode="v3" data={route.data} onStartNewDraw={navigateHome} />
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
