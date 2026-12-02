import React, { useEffect, useState } from 'react';
import { AlertCircle, Clock, Info, Loader2, Lock, RotateCcw } from 'lucide-react';
import type { LegacySecret, RevealPreviewResponse, RevealResultResponse } from '@shared/types';
import { ApiClientError, apiPreviewParticipant, apiRevealParticipant } from '../utils/api';
import { BrandMark } from './BrandMark';
import { FestiveGiftBox } from './FestiveGiftBox';
import { GiftIdeasSlot } from './GiftIdeasSlot';

type ParticipantRevealProps =
  | {
      mode: 'v3';
      token: string;
      onStartNewDraw: () => void;
    }
  | {
      mode: 'legacy';
      legacyData: LegacySecret;
      onStartNewDraw: () => void;
    };

function formatDate(epochSeconds: number): string {
  return new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(new Date(epochSeconds * 1000));
}

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function waitMs(ms: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

export const ParticipantReveal: React.FC<ParticipantRevealProps> = (props) => {
  const [preview, setPreview] = useState<RevealPreviewResponse | null>(null);
  const [revealed, setRevealed] = useState<RevealResultResponse | null>(null);
  const [legacyOpened, setLegacyOpened] = useState(false);

  const [isLoadingPreview, setIsLoadingPreview] = useState(props.mode === 'v3');
  const [isOpening, setIsOpening] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const identityKey =
    props.mode === 'v3'
      ? `v3:${props.token}`
      : `legacy:${props.legacyData.giver}:${props.legacyData.receiver}`;

  useEffect(() => {
    // Always reset reveal state when navigating to a different participant link
    setPreview(null);
    setRevealed(null);
    setLegacyOpened(false);
    setIsOpening(false);
    setError(null);

    if (props.mode !== 'v3') {
      setIsLoadingPreview(false);
      return;
    }

    let cancelled = false;
    setIsLoadingPreview(true);

    // Fetch ONLY preview metadata (giver + eventTitle). NEVER fetches receiver until box click.
    apiPreviewParticipant(props.token)
      .then((data) => {
        if (!cancelled) {
          setPreview(data);
        }
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        if (err instanceof ApiClientError) {
          setError(err.message);
        } else {
          setError('Não foi possível carregar seu convite. Tente novamente em instantes.');
        }
      })
      .finally(() => {
        if (!cancelled) {
          setIsLoadingPreview(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [identityKey, props.mode, props.mode === 'v3' ? props.token : '']);

  const handleOpenGift = async () => {
    if (isOpening) return;
    const animationDelayMs = prefersReducedMotion() ? 0 : 480;

    if (props.mode === 'legacy') {
      if (legacyOpened) return;
      if (animationDelayMs > 0) {
        setIsOpening(true);
        await waitMs(animationDelayMs);
      }
      setLegacyOpened(true);
      setIsOpening(false);
      return;
    }

    if (revealed) return;
    setIsOpening(true);
    setError(null);

    try {
      const [result] = await Promise.all([
        apiRevealParticipant(props.token),
        animationDelayMs > 0 ? waitMs(animationDelayMs) : Promise.resolve(),
      ]);
      setRevealed(result);
    } catch (err) {
      if (err instanceof ApiClientError) {
        setError(err.message);
      } else {
        setError('Não foi possível abrir o presente agora. Toque novamente para tentar.');
      }
    } finally {
      setIsOpening(false);
    }
  };

  if (isLoadingPreview) {
    return (
      <div className="w-full bg-white rounded-3xl shadow-[0_14px_38px_rgba(32,42,37,0.08)] border border-ivory-border p-10 flex flex-col items-center text-center gap-4 animate-fade-in">
        <Loader2 className="w-9 h-9 text-pine animate-spin" aria-hidden="true" />
        <p className="font-display text-lg font-semibold text-graphite">
          Preparando seu presente...
        </p>
      </div>
    );
  }

  if (props.mode === 'v3' && !preview && error) {
    return (
      <div className="w-full bg-white rounded-3xl shadow-[0_14px_38px_rgba(32,42,37,0.08)] border border-ivory-border overflow-hidden animate-fade-in">
        <div aria-hidden="true" className="h-1.5 w-full bg-gradient-to-r from-wine via-gold to-pine" />
        <div className="p-7 sm:p-9 text-center space-y-5">
          <div className="w-12 h-12 rounded-full bg-wine-soft text-wine flex items-center justify-center mx-auto">
            <AlertCircle className="w-6 h-6" aria-hidden="true" />
          </div>
          <div className="space-y-2">
            <h1 className="font-display text-2xl font-bold text-graphite">Link indisponível</h1>
            <p className="text-sm sm:text-base text-graphite-muted max-w-md mx-auto leading-relaxed">
              {error}
            </p>
          </div>
          <button
            type="button"
            onClick={props.onStartNewDraw}
            className="inline-flex items-center justify-center gap-2 px-5 py-3 min-h-[44px] rounded-xl bg-pine hover:bg-pine-dark text-ivory font-semibold text-sm transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-pine/35"
          >
            <RotateCcw className="w-4 h-4" aria-hidden="true" />
            Criar um novo sorteio
          </button>
        </div>
      </div>
    );
  }

  const isLegacy = props.mode === 'legacy';
  const giverName = isLegacy ? props.legacyData.giver : (revealed?.giver ?? preview?.giver ?? '');
  const receiverName = isLegacy ? props.legacyData.receiver : (revealed?.receiver ?? null);
  const eventTitle = isLegacy ? null : (revealed?.eventTitle ?? preview?.eventTitle ?? null);
  const expiresAt = isLegacy ? null : (revealed?.expiresAt ?? preview?.expiresAt ?? null);
  const isOpened = isLegacy ? legacyOpened : Boolean(revealed);

  return (
    <div className="w-full space-y-4 animate-pop">
      {isLegacy && (
        <div
          role="note"
          className="flex items-start gap-2.5 bg-gold-soft border border-gold/55 rounded-2xl p-3.5 text-xs sm:text-sm text-graphite"
        >
          <Info className="w-4 h-4 text-gold-deep mt-0.5 shrink-0" aria-hidden="true" />
          <span>
            <strong>Link da versão anterior (compatibilidade):</strong> este endereço foi gerado
            antes da versão 3.0 e não possui validação nem armazenamento protegido em servidor.
          </span>
        </div>
      )}

      {!isOpened ? (
        <div className="relative overflow-hidden rounded-3xl bg-white border border-ivory-border shadow-[0_16px_42px_rgba(32,42,37,0.09)]">
          <div
            aria-hidden="true"
            className="h-1.5 w-full bg-gradient-to-r from-wine via-gold to-pine"
          />

          <div className="p-7 sm:p-10 flex flex-col items-center text-center">
            <div className="flex items-center gap-2 mb-4">
              <BrandMark className="w-7 h-7" />
              <span className="px-3 py-1 bg-ivory border border-ivory-border text-graphite-muted rounded-full text-xs font-semibold tracking-wide">
                {eventTitle ? eventTitle : 'Amigo Secreto Festivo'}
              </span>
            </div>

            <h1 className="font-display text-3xl sm:text-4xl font-bold text-graphite mb-2">
              Olá, <span className="text-wine">{giverName}</span>!
            </h1>

            <p className="text-graphite-muted mb-6 max-w-xs mx-auto text-sm sm:text-base leading-relaxed">
              Seu amigo secreto já foi sorteado. Toque na caixa para abrir o presente e descobrir
              quem você tirou.
            </p>

            <button
              type="button"
              onClick={() => void handleOpenGift()}
              disabled={isOpening}
              aria-label={`Abrir caixa de presente e revelar o amigo secreto de ${giverName}`}
              className="group flex flex-col items-center gap-3 px-6 py-4 rounded-3xl cursor-pointer transition-all hover:bg-ivory/70 active:scale-[0.98] disabled:cursor-wait focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-pine/35"
            >
              <FestiveGiftBox isOpening={isOpening} />
              <span className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full bg-pine text-ivory text-sm font-bold shadow-[0_6px_16px_rgba(23,84,59,0.25)] group-hover:bg-pine-dark transition-colors">
                {isOpening ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin text-gold-light" aria-hidden="true" />
                    Abrindo presente...
                  </>
                ) : (
                  'Toque na caixa para abrir'
                )}
              </span>
            </button>

            {error && (
              <div
                role="alert"
                className="mt-5 flex items-start gap-2 bg-wine-soft border border-wine/25 rounded-xl p-3 text-xs sm:text-sm text-wine-deep text-left"
              >
                <AlertCircle className="w-4 h-4 text-wine mt-0.5 shrink-0" aria-hidden="true" />
                <span>{error}</span>
              </div>
            )}

            {expiresAt && (
              <p className="mt-6 text-xs text-graphite-muted inline-flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                Convite válido até {formatDate(expiresAt)}
              </p>
            )}
          </div>
        </div>
      ) : (
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-wine via-wine-dark to-wine-deep p-4 sm:p-5 shadow-[0_18px_46px_rgba(153,31,50,0.28)] animate-pop">
          {/* Moldura editorial dourada interna (convite festivo) */}
          <div className="relative rounded-2xl border border-gold/55 px-6 py-9 sm:px-10 sm:py-12 flex flex-col items-center text-center text-ivory">
            {/* Estrelas ornamentais discretas nos cantos */}
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              className="w-4 h-4 text-gold/75 absolute top-4 left-4"
              fill="currentColor"
            >
              <path d="M12 2L14 9.5L21.5 12L14 14.5L12 22L10 14.5L2.5 12L10 9.5L12 2Z" />
            </svg>
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              className="w-4 h-4 text-gold/75 absolute top-4 right-4"
              fill="currentColor"
            >
              <path d="M12 2L14 9.5L21.5 12L14 14.5L12 22L10 14.5L2.5 12L10 9.5L12 2Z" />
            </svg>
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              className="w-4 h-4 text-gold/50 absolute bottom-4 left-4"
              fill="currentColor"
            >
              <path d="M12 2L14 9.5L21.5 12L14 14.5L12 22L10 14.5L2.5 12L10 9.5L12 2Z" />
            </svg>
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              className="w-4 h-4 text-gold/50 absolute bottom-4 right-4"
              fill="currentColor"
            >
              <path d="M12 2L14 9.5L21.5 12L14 14.5L12 22L10 14.5L2.5 12L10 9.5L12 2Z" />
            </svg>

            <span className="inline-block px-3.5 py-1 rounded-full bg-black/20 border border-gold/40 text-gold-light text-xs font-semibold tracking-wider uppercase mb-5">
              {eventTitle ? eventTitle : 'Amigo Secreto Festivo'}
            </span>

            <p className="text-sm sm:text-base font-medium text-ivory/90 tracking-widest uppercase mb-2">
              {giverName}, você tirou
            </p>

            {/* Apresentação valorizada do nome sorteado */}
            <h1 className="font-display text-4xl sm:text-6xl font-bold text-gold-light drop-shadow-[0_3px_14px_rgba(0,0,0,0.32)] break-words max-w-full leading-[1.12] my-1">
              {receiverName}
            </h1>

            <div
              aria-hidden="true"
              className="w-20 h-0.5 rounded-full bg-gradient-to-r from-transparent via-gold to-transparent my-6"
            />

            <div className="inline-flex items-center gap-2 bg-black/25 border border-gold/30 px-4 py-2.5 rounded-xl max-w-sm">
              <Lock className="w-4 h-4 text-gold shrink-0" aria-hidden="true" />
              <p className="text-ivory/95 font-medium text-xs sm:text-sm">
                Guarde segredo até o dia da festa!
              </p>
            </div>

            <div className="mt-7 flex flex-col items-center gap-2.5">
              {expiresAt && (
                <p className="text-xs text-ivory/80">
                  Este link expira em {formatDate(expiresAt)}.
                </p>
              )}
              <button
                type="button"
                onClick={props.onStartNewDraw}
                className="inline-flex items-center gap-2 px-4 py-2 min-h-[40px] rounded-xl text-ivory/95 hover:text-white hover:bg-white/10 text-sm font-semibold underline underline-offset-4 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-gold/50"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                Fazer um novo sorteio
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Espaço estrutural reservado para sugestões de presentes futuras (desativado na v3.0) */}
      {isOpened && <GiftIdeasSlot placement="post-reveal" />}
    </div>
  );
};
