import React, { useEffect, useState } from 'react';
import { ArrowRight, Gift, Info, Loader2, Lock, RotateCcw } from 'lucide-react';
import type { LegacySecret, StaticRevealData } from '@shared/types';
import { areAffiliateOffersVisible } from '../config/affiliates';
import { BrandMark } from './BrandMark';
import { FestiveGiftBox } from './FestiveGiftBox';
import { PixSupportCard } from './PixSupportCard';

type ParticipantRevealProps =
  | {
      mode: 'v3';
      data: StaticRevealData;
      onStartNewDraw: () => void;
      onOpenGifts: () => void;
    }
  | {
      mode: 'legacy';
      legacyData: LegacySecret;
      onStartNewDraw: () => void;
      onOpenGifts: () => void;
    };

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
  const [isOpened, setIsOpened] = useState(false);
  const [isOpening, setIsOpening] = useState(false);

  const isLegacy = props.mode === 'legacy';
  const giverName = isLegacy ? props.legacyData.giver : props.data.giver;
  const receiverName = isLegacy ? props.legacyData.receiver : props.data.receiver;
  const eventTitle = isLegacy ? null : props.data.eventTitle;

  const identityKey = `${props.mode}:${giverName}:${receiverName}:${eventTitle ?? ''}`;

  useEffect(() => {
    // Reseta o estado de abertura sempre que o usuário navegar para outro link na mesma aba
    setIsOpened(false);
    setIsOpening(false);
  }, [identityKey]);

  const handleOpenGift = async () => {
    if (isOpened || isOpening) return;
    const animationDelayMs = prefersReducedMotion() ? 0 : 480;

    if (animationDelayMs > 0) {
      setIsOpening(true);
      await waitMs(animationDelayMs);
    }

    setIsOpened(true);
    setIsOpening(false);
  };

  const trimmedReceiverLength = receiverName.trim().length;
  const receiverNameSizeClass =
    trimmedReceiverLength > 26
      ? 'text-[1.9rem] min-[360px]:text-[2.15rem] sm:text-[2.9rem] leading-[1.14]'
      : trimmedReceiverLength > 14
        ? 'text-[2.4rem] min-[360px]:text-[2.75rem] sm:text-[3.75rem] leading-[1.1]'
        : 'text-[3.2rem] min-[360px]:text-[3.65rem] sm:text-[4.85rem] leading-[1.05]';

  return (
    <div className="w-full space-y-5 animate-pop">
      {isLegacy && (
        <div
          role="note"
          className="flex items-start gap-2.5 bg-gold-soft border border-gold/55 rounded-2xl p-3.5 text-xs sm:text-sm text-graphite"
        >
          <Info className="w-4 h-4 text-gold-deep mt-0.5 shrink-0" aria-hidden="true" />
          <span>
            <strong>Link da versão anterior (compatibilidade):</strong> este endereço foi gerado em
            uma versão anterior e continua funcionando normalmente no navegador.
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

            <h1 className="font-display text-2xl sm:text-4xl font-bold text-graphite mb-2 break-words [overflow-wrap:anywhere] max-w-full">
              Olá, <span className="text-wine">{giverName}</span>!
            </h1>

            <p className="text-graphite-muted mb-6 max-w-sm mx-auto text-sm sm:text-base leading-relaxed">
              Seu papelzinho digital está pronto. Toque na caixa para ver quem você tirou e mantenha
              este link em privado, pois quem tiver acesso a ele poderá abrir o resultado.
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
          </div>
        </div>
      ) : (
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-wine via-wine-dark to-wine-deep p-4 sm:p-5 shadow-[0_18px_46px_rgba(153,31,50,0.28)] animate-pop">
          {/* Moldura editorial dourada interna */}
          <div className="relative rounded-2xl border border-gold/55 px-6 py-9 sm:px-10 sm:py-12 flex flex-col items-center text-center text-ivory">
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
            <h1
              className={`font-display font-bold text-gold-light tracking-[-0.015em] drop-shadow-[0_4px_18px_rgba(0,0,0,0.38)] break-words [overflow-wrap:anywhere] max-w-full my-1.5 ${receiverNameSizeClass}`}
            >
              {receiverName}
            </h1>

            <div
              aria-hidden="true"
              className="w-20 h-0.5 rounded-full bg-gradient-to-r from-transparent via-gold to-transparent my-6"
            />

            <div className="inline-flex items-center gap-2 bg-black/25 border border-gold/30 px-4 py-2.5 rounded-xl max-w-sm">
              <Lock className="w-4 h-4 text-gold shrink-0" aria-hidden="true" />
              <p className="text-ivory/95 font-medium text-xs sm:text-sm">
                Guarde segredo até o dia da brincadeira e não compartilhe este link.
              </p>
            </div>

            <div className="mt-7">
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

      {/* Direcionamento para a página pública de presentes sem transmitir dados do sorteio */}
      {isOpened && areAffiliateOffersVisible() && (
        <section
          aria-labelledby="reveal-gift-ideas-heading"
          className="w-full bg-white rounded-3xl border border-ivory-border shadow-[0_12px_32px_rgba(32,42,37,0.07)] overflow-hidden animate-fade-in"
        >
          <div
            aria-hidden="true"
            className="h-1 w-full bg-gradient-to-r from-pine via-gold to-wine"
          />
          <div className="p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3.5 min-w-0">
              <div className="w-11 h-11 rounded-2xl bg-gold-soft border border-gold/50 text-gold-deep flex items-center justify-center shrink-0 mt-0.5">
                <Gift className="w-5 h-5" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <h2
                  id="reveal-gift-ideas-heading"
                  className="font-display text-[1.12rem] sm:text-[1.22rem] font-bold text-graphite leading-snug text-balance"
                >
                  Já sabe quem tirou. E o presente?
                </h2>
                <p className="text-[13.5px] sm:text-sm text-graphite-muted mt-1 leading-relaxed">
                  Confira ideias de presentes para diferentes orçamentos.
                </p>
              </div>
            </div>

            <a
              href="/presentes"
              onClick={(event) => {
                if (
                  event.defaultPrevented ||
                  event.button !== 0 ||
                  event.metaKey ||
                  event.ctrlKey ||
                  event.shiftKey ||
                  event.altKey
                ) {
                  return;
                }
                event.preventDefault();
                props.onOpenGifts();
              }}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 min-h-[48px] px-5 py-2.5 rounded-xl bg-pine hover:bg-pine-dark active:bg-[#0D3323] active:scale-[0.99] text-ivory font-bold text-sm whitespace-nowrap shadow-[0_6px_16px_rgba(23,84,59,0.22)] hover:shadow-[0_8px_20px_rgba(23,84,59,0.28)] transition-all shrink-0 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-pine/35"
            >
              Encontrar um presente
              <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
            </a>
          </div>
        </section>
      )}

      {/* Contribuição voluntária discreta via Pix após a revelação */}
      {isOpened && <PixSupportCard placement="reveal" />}
    </div>
  );
};
