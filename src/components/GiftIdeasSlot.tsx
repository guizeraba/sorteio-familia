import React from 'react';
import { ExternalLink, Gift, Megaphone } from 'lucide-react';
import {
  AFFILIATE_ADVERTISING_NOTICE,
  AFFILIATE_PRICE_DISCLAIMER,
  areAffiliateOffersVisible,
  GIFT_CATEGORIES,
  isValidAffiliateUrl,
} from '../config/affiliates';

/**
 * Card compacto de sugestões de presentes exibido após a revelação,
 * mantendo a mesma largura do card de revelação e bloqueio de ativação pública.
 */
export const GiftIdeasSlot: React.FC = () => {
  if (!areAffiliateOffersVisible()) {
    return null;
  }

  const validCategories = GIFT_CATEGORIES.filter((cat) => isValidAffiliateUrl(cat.url));
  if (validCategories.length === 0) {
    return null;
  }

  return (
    <section
      aria-labelledby="gift-ideas-heading"
      className="w-full bg-white rounded-3xl border border-ivory-border shadow-[0_10px_28px_rgba(32,42,37,0.06)] overflow-hidden animate-fade-in"
    >
      <div
        aria-hidden="true"
        className="h-1 w-full bg-gradient-to-r from-pine via-gold to-wine"
      />

      <div className="p-4 sm:p-6 space-y-4">
        <div className="flex items-start gap-3">
          <div className="w-9 h-9 rounded-xl bg-gold-soft border border-gold/45 text-gold-deep flex items-center justify-center shrink-0 mt-0.5">
            <Gift className="w-4 h-4" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <h2
              id="gift-ideas-heading"
              className="font-display text-lg sm:text-xl font-bold text-graphite leading-snug"
            >
              Já escolheu o presente?
            </h2>
            <p className="text-xs sm:text-sm text-graphite-muted mt-0.5">
              Confira nossas sugestões no Mercado Livre.
            </p>
          </div>
        </div>

        {/* Grade compacta de 2 colunas com 4 cartões clicáveis */}
        <div className="grid grid-cols-2 gap-2.5 sm:gap-3">
          {validCategories.map((category) => (
            <a
              key={category.id}
              href={category.url}
              target="_blank"
              rel="noopener noreferrer sponsored nofollow"
              className="group flex flex-col justify-between gap-2 min-h-[68px] rounded-2xl bg-ivory/80 hover:bg-pine hover:border-pine border border-ivory-border p-3.5 transition-colors focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-pine/30"
            >
              <span className="font-bold text-sm sm:text-[15px] text-graphite group-hover:text-ivory leading-snug break-words">
                {category.label}
              </span>
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-pine group-hover:text-gold-light">
                Ver lista
                <ExternalLink className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              </span>
            </a>
          ))}
        </div>

        <div
          role="note"
          className="flex items-start gap-2 rounded-xl bg-gold-soft/75 border border-gold/45 px-3 py-2.5 text-xs text-graphite leading-relaxed"
        >
          <Megaphone className="w-3.5 h-3.5 text-gold-deep mt-0.5 shrink-0" aria-hidden="true" />
          <p>
            {AFFILIATE_ADVERTISING_NOTICE} {AFFILIATE_PRICE_DISCLAIMER}
          </p>
        </div>
      </div>
    </section>
  );
};
