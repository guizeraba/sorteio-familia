import React, { useEffect, useId, useRef, useState } from 'react';
import { Check, Copy, Heart } from 'lucide-react';
import { PIX_RANDOM_KEY } from '../config/features';
import { copyTextWithFallback } from '../utils/clipboard';
import { trackPixCopy, trackPixOpen, type PixSupportPlacement } from '../utils/metrics';

interface PixSupportCardProps {
  placement: PixSupportPlacement;
}

/**
 * Seção discreta de contribuição voluntária via Pix.
 * Sem valor mínimo, sem cadastro e sem pop-ups automáticos.
 * Falhas de cópia ou métricas são isoladas e nunca afetam o sorteio.
 */
export const PixSupportCard: React.FC<PixSupportCardProps> = ({ placement }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [copyStatus, setCopyStatus] = useState<'idle' | 'copied' | 'fallback'>('idle');
  const resetTimerRef = useRef<number | null>(null);
  const headingId = useId();
  const panelId = useId();

  useEffect(() => {
    return () => {
      if (resetTimerRef.current !== null) {
        window.clearTimeout(resetTimerRef.current);
      }
    };
  }, []);

  const handleTogglePix = () => {
    const nextOpen = !isOpen;
    setIsOpen(nextOpen);
    if (nextOpen) {
      setCopyStatus('idle');
      trackPixOpen(placement);
    }
  };

  const handleCopyKey = async () => {
    try {
      const copied = await copyTextWithFallback(PIX_RANDOM_KEY);
      if (copied) {
        setCopyStatus('copied');
        trackPixCopy(placement);
        if (resetTimerRef.current !== null) {
          window.clearTimeout(resetTimerRef.current);
        }
        resetTimerRef.current = window.setTimeout(() => {
          setCopyStatus('idle');
        }, 3500);
      } else {
        setCopyStatus('fallback');
      }
    } catch {
      setCopyStatus('fallback');
    }
  };

  return (
    <section
      aria-labelledby={headingId}
      className="w-full bg-white/95 rounded-3xl border border-ivory-border shadow-[0_8px_24px_rgba(32,42,37,0.05)] p-5 sm:p-6 text-left"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3 min-w-0">
          <div className="w-10 h-10 rounded-2xl bg-wine-soft border border-wine/15 text-wine flex items-center justify-center shrink-0 mt-0.5">
            <Heart className="w-4 h-4" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <h2
              id={headingId}
              className="font-display text-[1.08rem] sm:text-[1.15rem] font-bold text-graphite leading-snug"
            >
              Gostou da ferramenta?
            </h2>
            <p className="text-[13px] sm:text-[13.5px] text-graphite-muted mt-1 leading-relaxed">
              O Amigo Secreto Festivo é gratuito. Se ele ajudou você e quiser contribuir para manter
              o projeto, qualquer valor é bem-vindo!
            </p>
          </div>
        </div>

        <button
          type="button"
          aria-expanded={isOpen}
          aria-controls={panelId}
          onClick={handleTogglePix}
          className={`w-full sm:w-auto inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2 rounded-xl text-sm font-bold whitespace-nowrap border transition-all cursor-pointer active:scale-[0.99] shrink-0 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-pine/30 ${
            isOpen
              ? 'bg-ivory text-graphite border-ivory-border hover:bg-gold-soft/60'
              : 'bg-pine-soft hover:bg-pine text-pine hover:text-ivory border-pine/25 hover:border-pine'
          }`}
        >
          <Heart className="w-4 h-4 shrink-0" aria-hidden="true" />
          Apoiar via Pix
        </button>
      </div>

      {isOpen && (
        <div
          id={panelId}
          className="mt-4 pt-4 border-t border-ivory-border/80 space-y-2.5 animate-fade-in"
        >
          <p className="text-xs font-semibold text-graphite-muted">Chave Pix aleatória</p>

          <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
            <code className="flex-1 min-w-0 block rounded-xl bg-ivory border border-ivory-border px-3.5 py-2.5 text-[12.5px] sm:text-[13px] font-mono text-graphite select-all break-all leading-snug">
              {PIX_RANDOM_KEY}
            </code>

            <button
              type="button"
              onClick={() => void handleCopyKey()}
              className={`w-full sm:w-auto inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 py-2 rounded-xl text-sm font-bold whitespace-nowrap transition-all cursor-pointer active:scale-[0.99] shrink-0 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-pine/35 ${
                copyStatus === 'copied'
                  ? 'bg-pine-dark text-ivory shadow-[0_4px_12px_rgba(17,63,44,0.22)]'
                  : 'bg-pine hover:bg-pine-dark active:bg-[#0D3323] text-ivory shadow-[0_4px_12px_rgba(23,84,59,0.18)]'
              }`}
            >
              {copyStatus === 'copied' ? (
                <>
                  <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
                  Chave copiada!
                </>
              ) : (
                <>
                  <Copy className="w-4 h-4 shrink-0" aria-hidden="true" />
                  Copiar chave Pix
                </>
              )}
            </button>
          </div>

          {copyStatus === 'copied' && (
            <p role="status" className="text-xs font-semibold text-pine">
              Chave Pix copiada. Agora basta colar no aplicativo do seu banco.
            </p>
          )}

          {copyStatus === 'fallback' && (
            <p role="status" className="text-xs text-graphite-muted">
              Não foi possível copiar automaticamente. Selecione a chave acima para copiar.
            </p>
          )}
        </div>
      )}
    </section>
  );
};
