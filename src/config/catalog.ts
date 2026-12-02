import { isValidAffiliateUrl, type GiftCategoryId } from './affiliates';

export type CatalogCategoryId = GiftCategoryId;
export type CatalogFilterId = 'all' | CatalogCategoryId;
export type ProductImagePermission = 'confirmed' | 'unverified-owner-authorized' | 'pending';

export interface CatalogFilterOption {
  id: CatalogFilterId;
  label: string;
}

export interface CatalogProduct {
  id: string;
  name: string;
  shortDescription: string;
  category: CatalogCategoryId;
  affiliateUrl: string;
  /**
   * Caminho local para a imagem otimizada do produto (ex.: '/produtos/caneca.webp').
   */
  imageSrc?: string;
  imageAlt?: string;
  /**
   * Registro de status de autorização de reprodução da imagem:
   * - 'confirmed': autorização de reprodução verificada.
   * - 'unverified-owner-authorized': autorização de reprodução não verificada;
   *   exibição pública habilitada por decisão expressa do proprietário em 02/12/2026.
   * - 'pending': exibida apenas em preview local (localhost / 127.0.0.1);
   *   em produção usa visual ilustrativo local.
   */
  imagePermission?: ProductImagePermission;
  visualKind?: 'mug' | 'gift';
}

export const CATALOG_FILTERS: readonly CatalogFilterOption[] = [
  { id: 'all', label: 'Todos' },
  { id: 'ate-30', label: 'Até R$ 30' },
  { id: 'ate-50', label: 'Até R$ 50' },
  { id: 'ate-100', label: 'Até R$ 100' },
  { id: 'criativos', label: 'Criativos' },
];

/**
 * Catálogo centralizado de produtos individuais oficiais (12 itens).
 * Ordenados de forma visualmente equilibrada na aba "Todos", alternando faixas e tipos de presente.
 * Não inclua links de coleções aqui (as coleções ficam em src/config/affiliates.ts).
 */
export const CATALOG_PRODUCTS: readonly CatalogProduct[] = [
  // Linha 1 (desktop): Até R$ 30, Até R$ 50, Até R$ 100, Criativos
  {
    id: 'suporte',
    name: 'Suporte ajustável para celular e tablet',
    shortDescription: 'Prático para assistir a vídeos, estudar ou trabalhar.',
    category: 'ate-30',
    affiliateUrl: 'https://meli.la/2GBbe5m',
    imageSrc: '/produtos/suporte.webp',
    imageAlt: 'Suporte ajustável para celular e tablet',
    imagePermission: 'unverified-owner-authorized',
    visualKind: 'gift',
  },
  {
    id: 'luminaria',
    name: 'Luminária de mesa LED recarregável',
    shortDescription: 'Três tons de luz para deixar o ambiente aconchegante.',
    category: 'ate-50',
    affiliateUrl: 'https://meli.la/2iQaeNE',
    imageSrc: '/produtos/luminaria.webp',
    imageAlt: 'Luminária de mesa LED recarregável',
    imagePermission: 'unverified-owner-authorized',
    visualKind: 'gift',
  },
  {
    id: 'cafeteira',
    name: 'Cafeteira prensa francesa 600 ml',
    shortDescription: 'Prepare café com praticidade e uma tampa de bambu.',
    category: 'ate-100',
    affiliateUrl: 'https://meli.la/2zJYYd6',
    imageSrc: '/produtos/cafeteira.webp',
    imageAlt: 'Cafeteira prensa francesa 600 ml',
    imagePermission: 'unverified-owner-authorized',
    visualKind: 'gift',
  },
  {
    id: 'cinema',
    name: 'Kit cinema personalizado',
    shortDescription: 'Almofada pipoqueira, balde e copo personalizados.',
    category: 'criativos',
    affiliateUrl: 'https://meli.la/1TsaBkB',
    imageSrc: '/produtos/cinema.webp',
    imageAlt: 'Kit cinema personalizado com almofada, balde e copos',
    imagePermission: 'unverified-owner-authorized',
    visualKind: 'gift',
  },

  // Linha 2 (desktop): Até R$ 30, Até R$ 50, Até R$ 100, Criativos
  {
    id: 'caneca',
    name: 'Caneca personalizada de porcelana',
    shortDescription: 'Personalize com fotos, frases ou estampas.',
    category: 'ate-30',
    affiliateUrl: 'https://meli.la/1DGnaJW',
    imageSrc: '/produtos/caneca.webp',
    imageAlt: 'Caneca personalizada de porcelana',
    imagePermission: 'unverified-owner-authorized',
    visualKind: 'mug',
  },
  {
    id: 'livro',
    name: 'A Psicologia Financeira',
    shortDescription: 'Uma leitura sobre dinheiro e comportamento.',
    category: 'ate-50',
    affiliateUrl: 'https://meli.la/2xrUstq',
    imageSrc: '/produtos/livro.webp',
    imageAlt: 'Livro A Psicologia Financeira',
    imagePermission: 'unverified-owner-authorized',
    visualKind: 'gift',
  },
  {
    id: 'granado',
    name: 'Kit Granado Terrapeutics Gengibre',
    shortDescription: 'Colônia, sabonete e creme para as mãos.',
    category: 'ate-100',
    affiliateUrl: 'https://meli.la/2f7KXfZ',
    imageSrc: '/produtos/granado.webp',
    imageAlt: 'Kit Granado Terrapeutics Gengibre',
    imagePermission: 'unverified-owner-authorized',
    visualKind: 'gift',
  },
  {
    id: 'taco',
    name: 'Taco Gato Cabra Queijo Pizza 8-bit',
    shortDescription: 'Jogo de cartas rápido para amigos e família.',
    category: 'criativos',
    affiliateUrl: 'https://meli.la/1GNofBq',
    imageSrc: '/produtos/taco.webp',
    imageAlt: 'Jogo de cartas Taco Gato Cabra Queijo Pizza 8-bit',
    imagePermission: 'unverified-owner-authorized',
    visualKind: 'gift',
  },

  // Linha 3 (desktop): Até R$ 30, Até R$ 50, Até R$ 100, Criativos
  {
    id: 'copo',
    name: 'Copo térmico Anweller 360 ml',
    shortDescription: 'Copo de inox com tampa para bebidas quentes ou geladas.',
    category: 'ate-30',
    affiliateUrl: 'https://meli.la/1HEpx2e',
    imageSrc: '/produtos/copo.webp',
    imageAlt: 'Copo térmico Anweller 360 ml',
    imagePermission: 'unverified-owner-authorized',
    visualKind: 'gift',
  },
  {
    id: 'acuse',
    name: 'Jogo de cartas Acuse!',
    shortDescription: 'Investigação e diversão entre amigos.',
    category: 'ate-50',
    affiliateUrl: 'https://meli.la/2wgp4mL',
    imageSrc: '/produtos/acuse.webp',
    imageAlt: 'Jogo de cartas Acuse!',
    imagePermission: 'unverified-owner-authorized',
    visualKind: 'gift',
  },
  {
    id: 'lenovo',
    name: 'Bolsa Lenovo T210 para notebook',
    shortDescription: 'Para transportar notebook de até 15,6 polegadas e acessórios.',
    category: 'ate-100',
    affiliateUrl: 'https://meli.la/2F8LJvB',
    imageSrc: '/produtos/lenovo.webp',
    imageAlt: 'Bolsa Lenovo T210 para notebook',
    imagePermission: 'unverified-owner-authorized',
    visualKind: 'gift',
  },
  {
    id: 'quebra-cabeca',
    name: 'Quebra-cabeça Era Uma Vez 1000 peças',
    shortDescription: 'Um desafio colorido para relaxar e montar em família.',
    category: 'criativos',
    affiliateUrl: 'https://meli.la/1v3pHSu',
    imageSrc: '/produtos/quebra-cabeca.webp',
    imageAlt: 'Quebra-cabeça Era Uma Vez 1000 peças',
    imagePermission: 'unverified-owner-authorized',
    visualKind: 'gift',
  },
];

export function isValidLocalProductImage(src: string | null | undefined): src is string {
  if (!src) return false;
  return /^\/[A-Za-z0-9/_.-]+\.(png|jpe?g|webp|avif|svg)$/i.test(src) && !src.includes('..');
}

/**
 * Determina se a imagem do produto pode ser exibida:
 * - 'confirmed': permitida em qualquer ambiente.
 * - 'unverified-owner-authorized': autorização de reprodução não verificada,
 *   publicação habilitada por decisão do proprietário.
 * - 'pending': exibida apenas em preview local (localhost / 127.0.0.1).
 */
export function canDisplayProductPhoto(
  product: Pick<CatalogProduct, 'imageSrc' | 'imagePermission'>,
  hostname?: string
): boolean {
  if (!isValidLocalProductImage(product.imageSrc)) return false;
  if (
    product.imagePermission === 'confirmed' ||
    product.imagePermission === 'unverified-owner-authorized'
  ) {
    return true;
  }
  const host = hostname ?? (typeof window !== 'undefined' ? window.location.hostname : '');
  return host === '127.0.0.1' || host === 'localhost';
}

export function getValidCatalogProducts(filter: CatalogFilterId = 'all'): CatalogProduct[] {
  return CATALOG_PRODUCTS.filter((product) => {
    if (!isValidAffiliateUrl(product.affiliateUrl)) return false;
    if (filter === 'all') return true;
    return product.category === filter;
  });
}
