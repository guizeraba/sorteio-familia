import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ExternalLink, Gift, Megaphone, Sparkles, Star } from 'lucide-react';
import {
  AFFILIATE_ADVERTISING_NOTICE,
  AFFILIATE_PRICE_DISCLAIMER,
  areAffiliateOffersVisible,
  GIFT_CATEGORIES,
  isValidAffiliateUrl,
} from '../config/affiliates';
import {
  canDisplayProductPhoto,
  CATALOG_FILTERS,
  CATEGORY_DISPLAY_LABELS,
  formatPriceBrl,
  formatRatingScore,
  formatReviewCount,
  formatVerifiedDate,
  getValidCatalogProducts,
  hasVerifiedPrice,
  hasVerifiedRating,
  type CatalogFilterId,
} from '../config/catalog';
import {
  trackCollectionClick,
  trackProductClick,
  trackShowcaseView,
  type ShowcaseEntrySource,
} from '../utils/metrics';
import { ProductVisual } from './ProductVisual';

interface GiftIdeasPageProps {
  entrySource?: ShowcaseEntrySource;
  onBack: () => void;
  onNavigateHome: () => void;
}

/**
 * Vitrine comercial pública (/presentes e #/presentes), acessível sem dados de sorteio.
 * Layout definitivo: 2 colunas compactas no celular e 4 colunas no desktop.
 */
export const GiftIdeasPage: React.FC<GiftIdeasPageProps> = ({
  entrySource = 'direct',
  onBack,
  onNavigateHome,
}) => {
  const [activeFilter, setActiveFilter] = useState<CatalogFilterId>('all');
  const trackedViewRef = useRef(false);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  useEffect(() => {
    if (!trackedViewRef.current) {
      trackedViewRef.current = true;
      trackShowcaseView(entrySource);
    }
  }, [entrySource]);

  const affiliatesEnabled = areAffiliateOffersVisible();
  const visibleProducts = affiliatesEnabled ? getValidCatalogProducts(activeFilter) : [];
  const validCollections = affiliatesEnabled
    ? GIFT_CATEGORIES.filter((cat) => isValidAffiliateUrl(cat.url))
    : [];
  const activeCollection =
    activeFilter === 'all'
      ? null
      : (validCollections.find((cat) => cat.id === activeFilter) ?? null);

  return (
    <div className="w-full space-y-5 sm:space-y-6 animate-fade-in">
      {/* Navegação discreta de retorno sem interferir no cabeçalho centralizado */}
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[44px] rounded-xl text-sm font-semibold text-graphite bg-white border border-ivory-border hover:bg-ivory active:bg-gold-soft/70 active:scale-[0.98] shadow-[0_2px_8px_rgba(32,42,37,0.04)] transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pine"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          Voltar
        </button>

        <button
          type="button"
          onClick={onNavigateHome}
          className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[44px] rounded-xl text-xs sm:text-sm font-semibold text-pine hover:text-pine-dark hover:bg-white/75 active:bg-white active:scale-[0.98] transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pine"
        >
          <Sparkles className="w-4 h-4 text-gold-deep shrink-0" aria-hidden="true" />
          Fazer sorteio
        </button>
      </div>

      {/* Cabeçalho centralizado da vitrine (preservando identidade visual) */}
      <header className="flex flex-col items-center text-center px-2">
        <div className="text-wine mb-1.5" aria-hidden="true">
          <Gift className="w-6 h-6 sm:w-7 sm:h-7 stroke-[2]" />
        </div>
        <h1 className="font-display font-bold text-wine text-[1.75rem] sm:text-[2.25rem] leading-[1.15] tracking-[-0.015em]">
          Encontre o presente ideal
        </h1>
        <p className="text-sm sm:text-[15.5px] text-graphite-muted mt-1 max-w-md">
          Selecionamos ideias para todos os bolsos.
        </p>

        {/* Filtros de categoria por orçamento */}
        <div
          role="group"
          aria-label="Filtrar sugestões de presentes por categoria"
          className="flex flex-wrap items-center justify-center gap-2 mt-4 sm:mt-5"
        >
          {CATALOG_FILTERS.map((filter) => {
            const isSelected = activeFilter === filter.id;
            return (
              <button
                key={filter.id}
                type="button"
                aria-pressed={isSelected}
                onClick={() => setActiveFilter(filter.id)}
                className={`min-h-[44px] px-3.5 sm:px-4 py-2 rounded-full text-[13px] sm:text-[13.5px] font-semibold whitespace-nowrap border transition-all cursor-pointer active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pine focus-visible:ring-offset-1 ${
                  isSelected
                    ? 'bg-pine text-ivory border-pine shadow-[0_3px_10px_rgba(23,84,59,0.22)] hover:bg-pine-dark'
                    : 'bg-white text-graphite border-ivory-border hover:border-pine/50 hover:text-pine hover:bg-pine-soft/40'
                }`}
              >
                {filter.label}
              </button>
            );
          })}
        </div>
      </header>

      {/* Aviso de publicidade visível acima da vitrine */}
      {affiliatesEnabled && (
        <div className="space-y-3.5 sm:space-y-4">
          <p role="note" className="text-xs sm:text-[13px] text-graphite-muted leading-relaxed px-0.5">
            <strong className="font-semibold text-graphite">Publicidade</strong> • Podemos receber
            uma comissão pelas compras realizadas por esses links. {AFFILIATE_PRICE_DISCLAIMER}
          </p>

          {/* Grade definitiva: 2 colunas compactas no celular e 4 colunas no desktop */}
          {visibleProducts.length > 0 ? (
            <ul
              aria-label="Produtos individuais selecionados"
              className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 min-[430px]:gap-3 sm:gap-4"
            >
              {visibleProducts.map((product, index) => {
                const showProductPhoto = canDisplayProductPhoto(product);
                const showVerifiedRating = hasVerifiedRating(product);
                const showVerifiedPrice = hasVerifiedPrice(product);
                const isPriorityImage = index < 2;
                const isEagerImage = index < 4;
                const imageFit = product.imageFit ?? 'studio';
                const categoryLabel = CATEGORY_DISPLAY_LABELS[product.category];

                const mediaFrameClasses =
                  imageFit === 'bleed'
                    ? 'aspect-square bg-[#F6F2EA] p-0'
                    : imageFit === 'scene'
                      ? 'aspect-square bg-[#F5F1E9] p-1.5'
                      : 'aspect-square bg-white p-1.5 sm:p-2';

                const imageClasses =
                  imageFit === 'bleed'
                    ? 'w-full h-full object-cover transition-transform duration-200 group-hover/media:scale-[1.03]'
                    : imageFit === 'scene'
                      ? 'w-full h-full object-contain rounded-lg transition-transform duration-200 group-hover/media:scale-[1.03]'
                      : 'w-full h-full object-contain transition-transform duration-200 group-hover/media:scale-[1.03]';

                return (
                  <li
                    key={product.id}
                    className="bg-white rounded-2xl border border-ivory-border shadow-[0_6px_20px_rgba(32,42,37,0.05)] hover:shadow-[0_10px_26px_rgba(32,42,37,0.09)] transition-shadow overflow-hidden flex flex-col h-full"
                  >
                    {/* 1. Fotografia real do produto em destaque e clicável */}
                    <a
                      href={product.affiliateUrl}
                      target="_blank"
                      rel="noopener noreferrer sponsored nofollow"
                      aria-label={`Ver imagem de ${product.name} no Mercado Livre`}
                      onClick={() =>
                        trackProductClick({
                          productId: product.id,
                          category: product.category,
                          activeFilter,
                          surface: 'image',
                        })
                      }
                      className={`group/media block w-full overflow-hidden border-b border-ivory-border/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-pine ${mediaFrameClasses}`}
                    >
                      {showProductPhoto && product.imageSrc ? (
                        <img
                          src={product.imageSrc}
                          alt={product.imageAlt ?? product.name}
                          width={product.imageWidth}
                          height={product.imageHeight}
                          loading={isEagerImage ? 'eager' : 'lazy'}
                          fetchPriority={isPriorityImage ? 'high' : undefined}
                          decoding="async"
                          className={imageClasses}
                        />
                      ) : (
                        <ProductVisual
                          kind={product.visualKind}
                          label={product.imageAlt ?? product.name}
                        />
                      )}
                    </a>

                    {/* Corpo do card com hierarquia clara e escaneável */}
                    <div className="flex flex-col flex-1 p-2.5 min-[390px]:p-3 sm:p-4">
                      {/* 2. Pequeno selo com benefício verdadeiro (e faixa discreta na aba Todos) */}
                      {(product.benefitBadge || activeFilter === 'all') && (
                        <div className="flex flex-wrap items-center gap-1.5 mb-1.5 sm:mb-2">
                          {product.benefitBadge && (
                            <span className="inline-flex items-center rounded-full bg-pine-soft text-pine font-semibold tracking-wide px-2 py-0.5 text-[10.5px] min-[390px]:text-[11px] sm:px-2.5 sm:text-[11.5px]">
                              {product.benefitBadge}
                            </span>
                          )}
                          {activeFilter === 'all' && (
                            <span className="font-medium text-graphite-muted text-[10.5px] min-[390px]:text-[11px] sm:text-[11.5px]">
                              {categoryLabel}
                            </span>
                          )}
                        </div>
                      )}

                      {/* 3. Nome do produto clicável com boa legibilidade */}
                      <h2 className="font-bold text-graphite break-words text-[13.5px] min-[390px]:text-[14px] sm:text-[15.5px] leading-[1.28] sm:leading-[1.32]">
                        <a
                          href={product.affiliateUrl}
                          target="_blank"
                          rel="noopener noreferrer sponsored nofollow"
                          onClick={() =>
                            trackProductClick({
                              productId: product.id,
                              category: product.category,
                              activeFilter,
                              surface: 'title',
                            })
                          }
                          className="text-graphite hover:text-pine hover:underline underline-offset-2 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pine rounded-sm"
                        >
                          {product.name}
                        </a>
                      </h2>

                      {/* 4. Avaliação e quantidade de avaliações (apenas quando verificadas) */}
                      {showVerifiedRating &&
                        typeof product.rating === 'number' &&
                        typeof product.reviewCount === 'number' && (
                          <div
                            className="inline-flex items-center gap-1 mt-1.5 text-graphite text-[11.5px] sm:text-[12.5px]"
                            aria-label={`Avaliação ${formatRatingScore(product.rating)} de 5 com ${formatReviewCount(product.reviewCount)}`}
                          >
                            <Star
                              className="w-3.5 h-3.5 text-gold-deep fill-gold shrink-0"
                              aria-hidden="true"
                            />
                            <span className="font-bold tabular-nums">
                              {formatRatingScore(product.rating)}
                            </span>
                            <span className="text-graphite-muted">
                              ({formatReviewCount(product.reviewCount)})
                            </span>
                          </div>
                        )}

                      {/* 5. Descrição curta que evidencia a utilidade do presente */}
                      <p className="text-graphite-muted mt-1.5 text-[12px] min-[390px]:text-[12.5px] sm:text-[13px] leading-[1.4] sm:leading-[1.46] mb-3 sm:mb-4">
                        {product.shortDescription}
                      </p>

                      {/* Rodapé alinhado entre cards: preço em destaque + botão sólido */}
                      <div className="mt-auto pt-2.5 sm:pt-3 border-t border-ivory-border/70 space-y-2 sm:space-y-2.5">
                        {/* 6. Preço destacado em verde-escuro (quando verificado) ou indicação compacta */}
                        {showVerifiedPrice &&
                        typeof product.priceBrl === 'number' &&
                        product.verifiedAt ? (
                          <div>
                            <p className="font-extrabold text-pine leading-none tracking-tight tabular-nums text-[1.2rem] min-[390px]:text-[1.3rem] sm:text-[1.45rem]">
                              {formatPriceBrl(product.priceBrl)}
                            </p>
                            <p className="text-[11px] text-graphite-muted mt-1">
                              Verificado em {formatVerifiedDate(product.verifiedAt)}
                            </p>
                          </div>
                        ) : (
                          <p className="font-bold text-pine leading-snug text-[11.5px] min-[390px]:text-[12px] sm:text-[13px]">
                            Confira o preço atual
                          </p>
                        )}

                        {/* 7. Botão verde sólido "Ver no Mercado Livre" com área de toque >= 44px */}
                        <a
                          href={product.affiliateUrl}
                          target="_blank"
                          rel="noopener noreferrer sponsored nofollow"
                          aria-label={`Ver ${product.name} no Mercado Livre`}
                          onClick={() =>
                            trackProductClick({
                              productId: product.id,
                              category: product.category,
                              activeFilter,
                              surface: 'cta',
                            })
                          }
                          className="w-full inline-flex items-center justify-center rounded-xl bg-pine hover:bg-pine-dark active:bg-[#0D3323] active:scale-[0.99] text-ivory font-bold shadow-[0_4px_12px_rgba(23,84,59,0.18)] hover:shadow-[0_6px_16px_rgba(23,84,59,0.26)] transition-all focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-pine/35 min-h-[44px] sm:min-h-[46px] px-2 min-[390px]:px-2.5 sm:px-4 py-2 gap-1 sm:gap-2 text-[12px] min-[360px]:text-[12.5px] min-[390px]:text-[13px] sm:text-[14px] leading-[1.2] text-center"
                        >
                          <span>Ver no Mercado Livre</span>
                          <ExternalLink
                            className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0"
                            aria-hidden="true"
                          />
                        </a>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          ) : (
            <div className="bg-white rounded-2xl border border-ivory-border shadow-[0_6px_20px_rgba(32,42,37,0.05)] p-5 sm:p-6 text-center space-y-3">
              <p className="text-sm sm:text-base font-bold text-graphite">
                Novos produtos individuais desta faixa estão sendo selecionados.
              </p>
              <p className="text-xs sm:text-sm text-graphite-muted max-w-md mx-auto">
                Enquanto isso, você pode abrir diretamente a coleção oficial desta categoria no
                Mercado Livre ou ver todos os itens já selecionados.
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
                {activeCollection && (
                  <a
                    href={activeCollection.url}
                    target="_blank"
                    rel="noopener noreferrer sponsored nofollow"
                    onClick={() =>
                      trackCollectionClick({
                        category: activeCollection.id,
                        activeFilter,
                      })
                    }
                    className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 py-2 rounded-xl bg-pine hover:bg-pine-dark text-ivory text-xs sm:text-sm font-bold transition-colors focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-pine/30"
                  >
                    Ver coleção {activeCollection.label}
                    <ExternalLink className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  </a>
                )}
                <button
                  type="button"
                  onClick={() => setActiveFilter('all')}
                  className="inline-flex items-center justify-center min-h-[44px] px-4 py-2 rounded-xl border border-ivory-border bg-ivory/70 hover:bg-ivory text-graphite text-xs sm:text-sm font-semibold transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pine"
                >
                  Mostrar todos
                </button>
              </div>
            </div>
          )}

          {/* Coleções oficiais complementares (separadas dos produtos individuais) */}
          {validCollections.length > 0 && (
            <section
              aria-labelledby="gift-collections-heading"
              className="bg-white rounded-3xl border border-ivory-border shadow-[0_10px_28px_rgba(32,42,37,0.06)] overflow-hidden mt-6"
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
                      id="gift-collections-heading"
                      className="font-display text-lg sm:text-xl font-bold text-graphite leading-snug"
                    >
                      Mais opções em listas completas
                    </h2>
                    <p className="text-xs sm:text-sm text-graphite-muted mt-0.5">
                      Explore nossas coleções oficiais no Mercado Livre por faixa de valor.
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3">
                  {validCollections.map((collection) => (
                    <a
                      key={collection.id}
                      href={collection.url}
                      target="_blank"
                      rel="noopener noreferrer sponsored nofollow"
                      onClick={() =>
                        trackCollectionClick({
                          category: collection.id,
                          activeFilter,
                        })
                      }
                      className="group flex flex-col justify-between gap-2 min-h-[68px] rounded-2xl bg-ivory/80 hover:bg-pine hover:border-pine active:bg-pine-dark active:scale-[0.99] border border-ivory-border p-3.5 transition-all focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-pine/30"
                    >
                      <span className="font-bold text-sm sm:text-[15px] text-graphite group-hover:text-ivory leading-snug break-words">
                        {collection.label}
                      </span>
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-pine group-hover:text-gold-light">
                        Ver coleção
                        <ExternalLink className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      </span>
                    </a>
                  ))}
                </div>

                <div
                  role="note"
                  className="flex items-start gap-2 rounded-xl bg-gold-soft/75 border border-gold/45 px-3 py-2.5 text-xs text-graphite leading-relaxed"
                >
                  <Megaphone
                    className="w-3.5 h-3.5 text-gold-deep mt-0.5 shrink-0"
                    aria-hidden="true"
                  />
                  <p>
                    {AFFILIATE_ADVERTISING_NOTICE} {AFFILIATE_PRICE_DISCLAIMER}
                  </p>
                </div>
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
};
