import React, { useEffect, useState } from 'react';
import { ArrowLeft, ExternalLink, Gift, Megaphone, Sparkles } from 'lucide-react';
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
  getValidCatalogProducts,
  type CatalogFilterId,
} from '../config/catalog';
import { ProductVisual } from './ProductVisual';

interface GiftIdeasPageProps {
  onBack: () => void;
  onNavigateHome: () => void;
}

/**
 * Vitrine comercial pública (#/presentes), acessível sem dados de sorteio.
 * Combina produtos individuais confirmados e listas complementares por faixa de valor.
 */
export const GiftIdeasPage: React.FC<GiftIdeasPageProps> = ({ onBack, onNavigateHome }) => {
  const [activeFilter, setActiveFilter] = useState<CatalogFilterId>('all');

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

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
    <div className="w-full space-y-6 animate-fade-in">
      {/* Navegação discreta de retorno sem interferir no cabeçalho centralizado */}
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[44px] rounded-xl text-sm font-semibold text-graphite bg-white border border-ivory-border hover:bg-ivory shadow-[0_2px_8px_rgba(32,42,37,0.04)] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pine"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          Voltar
        </button>

        <button
          type="button"
          onClick={onNavigateHome}
          className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[44px] rounded-xl text-xs sm:text-sm font-semibold text-pine hover:text-pine-dark hover:bg-white/70 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pine"
        >
          <Sparkles className="w-4 h-4 text-gold-deep shrink-0" aria-hidden="true" />
          Fazer sorteio
        </button>
      </div>

      {/* Cabeçalho centralizado da vitrine (fiel à referência aprovada) */}
      <header className="flex flex-col items-center text-center px-2">
        <div className="text-wine mb-2" aria-hidden="true">
          <Gift className="w-6 h-6 sm:w-7 sm:h-7 stroke-[2]" />
        </div>
        <h1 className="font-display font-bold text-wine text-[1.85rem] sm:text-[2.25rem] leading-[1.15] tracking-[-0.015em]">
          Encontre o presente ideal
        </h1>
        <p className="text-sm sm:text-[15.5px] text-graphite-muted mt-1.5 max-w-md">
          Selecionamos ideias para todos os bolsos.
        </p>

        {/* Filtros de categoria */}
        <div
          role="group"
          aria-label="Filtrar sugestões de presentes por categoria"
          className="flex flex-wrap items-center justify-center gap-2 mt-5"
        >
          {CATALOG_FILTERS.map((filter) => {
            const isSelected = activeFilter === filter.id;
            return (
              <button
                key={filter.id}
                type="button"
                aria-pressed={isSelected}
                onClick={() => setActiveFilter(filter.id)}
                className={`min-h-[44px] px-4 py-2 rounded-full text-xs sm:text-[13.5px] font-semibold whitespace-nowrap border transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pine ${
                  isSelected
                    ? 'bg-pine text-ivory border-pine shadow-[0_3px_10px_rgba(23,84,59,0.2)]'
                    : 'bg-white text-graphite border-ivory-border hover:border-pine/40 hover:text-pine'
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
        <div className="space-y-4">
          <p role="note" className="text-xs text-graphite-muted leading-relaxed px-0.5">
            <strong className="font-semibold text-graphite">Publicidade</strong> • Podemos receber
            uma comissão pelas compras realizadas por esses links. {AFFILIATE_PRICE_DISCLAIMER}
          </p>

          {/* Grade de produtos individuais: 1 col (<360px), 2 cols mobile, 4 cols desktop */}
          {visibleProducts.length > 0 ? (
            <ul
              aria-label="Produtos individuais selecionados"
              className="grid grid-cols-1 min-[360px]:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4"
            >
              {visibleProducts.map((product) => {
                const showProductPhoto = canDisplayProductPhoto(product);

                return (
                  <li
                    key={product.id}
                    className="bg-white rounded-2xl border border-ivory-border shadow-[0_6px_20px_rgba(32,42,37,0.05)] p-2.5 sm:p-3 flex flex-col justify-between"
                  >
                    <div>
                      <div className="w-full aspect-[4/3] rounded-xl bg-[#F6F4EF] border border-ivory-border/70 overflow-hidden mb-3">
                        {showProductPhoto && product.imageSrc ? (
                          <img
                            src={product.imageSrc}
                            alt={product.imageAlt ?? product.name}
                            loading="lazy"
                            className="w-full h-full object-contain bg-white"
                          />
                        ) : (
                          <ProductVisual
                            kind={product.visualKind}
                            label={product.imageAlt ?? product.name}
                          />
                        )}
                      </div>

                      <h2 className="font-bold text-[14px] sm:text-[15px] text-graphite leading-snug break-words">
                        {product.name}
                      </h2>
                      <p className="text-[12px] sm:text-[12.5px] text-graphite-muted leading-[1.42] mt-1 mb-3">
                        {product.shortDescription}
                      </p>
                    </div>

                    <a
                      href={product.affiliateUrl}
                      target="_blank"
                      rel="noopener noreferrer sponsored nofollow"
                      aria-label={`Ver ${product.name} no Mercado Livre`}
                      className="w-full inline-flex items-center justify-center gap-1 min-[390px]:gap-1.5 min-h-[44px] px-2 min-[390px]:px-2.5 sm:px-3 py-2 rounded-xl bg-pine hover:bg-pine-dark text-ivory text-[10.5px] min-[390px]:text-[11.5px] min-[400px]:text-[12.5px] sm:text-[13px] font-bold whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-pine/30"
                    >
                      Ver no Mercado Livre
                      <ExternalLink
                        className="w-3 h-3 min-[390px]:w-3.5 min-[390px]:h-3.5 shrink-0"
                        aria-hidden="true"
                      />
                    </a>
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
                      className="group flex flex-col justify-between gap-2 min-h-[68px] rounded-2xl bg-ivory/80 hover:bg-pine hover:border-pine border border-ivory-border p-3.5 transition-colors focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-pine/30"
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
