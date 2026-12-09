import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AdminPanel } from './components/AdminPanel';
import { Footer } from './components/Footer';
import { GiftIdeasPage } from './components/GiftIdeasPage';
import { ParticipantReveal } from './components/ParticipantReveal';
import { PrivacyPolicy } from './components/PrivacyPolicy';
import { SeoContent } from './components/SeoContent';
import type { ShowcaseEntrySource } from './utils/metrics';
import { parseAppRoute, type AppRoute } from './utils/routing';

export const App: React.FC = () => {
  const [route, setRoute] = useState<AppRoute>({ kind: 'home' });
  const [invalidNotice, setInvalidNotice] = useState<string | null>(null);
  const [hasActiveDraw, setHasActiveDraw] = useState(false);
  const [giftEntrySource, setGiftEntrySource] = useState<ShowcaseEntrySource>('direct');
  const previousNonGiftLocationRef = useRef<{ pathname: string; hash: string } | null>(null);
  const pendingGiftSourceRef = useRef<ShowcaseEntrySource | null>(null);

  const syncFromLocation = useCallback(() => {
    const currentPathname = window.location.pathname;
    const currentHash = window.location.hash;
    const { route: parsed, invalidLink } = parseAppRoute(currentPathname, currentHash);

    if (parsed.kind !== 'gifts') {
      previousNonGiftLocationRef.current = {
        pathname: currentPathname,
        hash: currentHash,
      };
    } else {
      if (pendingGiftSourceRef.current) {
        setGiftEntrySource(pendingGiftSourceRef.current);
        pendingGiftSourceRef.current = null;
      } else {
        setGiftEntrySource('direct');
      }
    }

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
    syncFromLocation();
    window.addEventListener('hashchange', syncFromLocation);
    window.addEventListener('popstate', syncFromLocation);
    return () => {
      window.removeEventListener('hashchange', syncFromLocation);
      window.removeEventListener('popstate', syncFromLocation);
    };
  }, [syncFromLocation]);

  const navigateHome = useCallback(() => {
    setInvalidNotice(null);
    if (window.location.pathname !== '/' || window.location.search || window.location.hash) {
      window.history.pushState(null, '', '/');
      syncFromLocation();
    } else {
      setRoute({ kind: 'home' });
    }
  }, [syncFromLocation]);

  const navigateToGifts = useCallback(
    (source: ShowcaseEntrySource) => {
      pendingGiftSourceRef.current = source;
      // Limpa qualquer fragmento privado ao transitar para a rota pública /presentes
      window.history.pushState({ from: source }, '', '/presentes');
      syncFromLocation();
    },
    [syncFromLocation]
  );

  const navigateBackFromGifts = useCallback(() => {
    const prev = previousNonGiftLocationRef.current;
    if (prev && (prev.hash.startsWith('#/r/') || prev.hash.includes('secret='))) {
      window.history.pushState(null, '', `/${prev.hash}`);
      syncFromLocation();
      return;
    }
    navigateHome();
  }, [navigateHome, syncFromLocation]);

  const openPrivacy = useCallback(() => {
    if (window.location.pathname !== '/') {
      window.history.pushState(null, '', '/#/privacidade');
      syncFromLocation();
    } else {
      window.location.hash = '/privacidade';
    }
  }, [syncFromLocation]);

  const mainWidthClass =
    route.kind === 'gifts'
      ? 'max-w-2xl lg:max-w-[1120px]'
      : route.kind === 'home' && hasActiveDraw
        ? 'max-w-2xl lg:max-w-[940px]'
        : 'max-w-2xl';

  return (
    <div className="min-h-screen font-sans flex flex-col items-center px-3.5 py-6 sm:px-6 sm:py-10">
      <main className={`w-full flex-1 flex flex-col items-center justify-center ${mainWidthClass}`}>
        {route.kind === 'privacy' && <PrivacyPolicy onBack={navigateHome} />}

        {route.kind === 'gifts' && (
          <GiftIdeasPage
            entrySource={giftEntrySource}
            onBack={navigateBackFromGifts}
            onNavigateHome={navigateHome}
          />
        )}

        {route.kind === 'home' && (
          <>
            <AdminPanel
              initialNotice={invalidNotice}
              onClearInitialNotice={() => setInvalidNotice(null)}
              onOpenPrivacy={openPrivacy}
              onNavigateHome={navigateHome}
              onActiveDrawChange={setHasActiveDraw}
            />
            {!hasActiveDraw && <SeoContent onOpenGifts={() => navigateToGifts('home')} />}
          </>
        )}

        {route.kind === 'participant' && (
          <ParticipantReveal
            mode="v3"
            data={route.data}
            onStartNewDraw={navigateHome}
            onOpenGifts={() => navigateToGifts('reveal')}
          />
        )}

        {route.kind === 'legacy' && (
          <ParticipantReveal
            mode="legacy"
            legacyData={route.data}
            onStartNewDraw={navigateHome}
            onOpenGifts={() => navigateToGifts('reveal')}
          />
        )}
      </main>

      <Footer onOpenPrivacy={openPrivacy} />
    </div>
  );
};

export default App;
