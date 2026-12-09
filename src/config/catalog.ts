import { isValidAffiliateUrl, type GiftCategoryId } from './affiliates';

export type CatalogCategoryId = GiftCategoryId;
export type CatalogFilterId = 'all' | CatalogCategoryId;
export type ProductImagePermission = 'confirmed' | 'unverified-owner-authorized' | 'pending';
export type ProductImageFit = 'bleed' | 'studio' | 'scene';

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
   * Pequeno selo opcional com benefício verdadeiro do produto, quando pertinente.
   * Deve refletir apenas características factuais do item.
   */
  benefitBadge?: string;
  /**
   * Identificação curta opcional exibida acima do título (compatibilidade).
   */
  highlight?: string;
  /**
   * Campos comerciais opcionais preparados para futura integração oficial autorizada.
   * Nunca preencher com valores inventados ou não verificados.
   */
  priceBrl?: number;
  rating?: number;
  reviewCount?: number;
  /** Data de verificação no formato ISO YYYY-MM-DD (ex.: '2026-12-08'). */
  verifiedAt?: string;
  /**
   * Caminho local para a imagem otimizada do produto (ex.: '/produtos/caneca.webp').
   */
  imageSrc?: string;
  imageAlt?: string;
  /** Dimensões intrínsecas da imagem local para evitar deslocamento de layout (CLS). */
  imageWidth?: number;
  imageHeight?: number;
  /**
   * Tratamento visual da fotografia para aproveitar melhor o espaço sem cortar produtos:
   * - 'bleed': fotografia quadrada ambientada (preenche o quadro quadrado sem bordas brancas).
   * - 'scene': fotografia ambientada vertical (usa fundo neutro suave sem cortes).
   * - 'studio': fotografia com fundo branco recortado (usa respiro compacto sobre branco).
   */
  imageFit?: ProductImageFit;
  /**
   * Registro de status de autorização de reprodução da imagem:
   * - 'confirmed': autorização de reprodução verificada.
   * - 'unverified-owner-authorized': autorização de reprodução comercial não verificada
   *   independentemente; exibição pública habilitada por decisão expressa do proprietário
   *   (lote inicial em 02/12/2026 e lote completo de 16 produtos da v3.2 em 08/12/2026).
   * - 'pending': exibida apenas em preview local (localhost / 127.0.0.1);
   *   em produção usa visual ilustrativo local.
   */
  imagePermission?: ProductImagePermission;
  visualKind?: 'mug' | 'gift';
}

export const CATEGORY_DISPLAY_LABELS: Readonly<Record<CatalogCategoryId, string>> = {
  'ate-30': 'Até R$ 30',
  'ate-50': 'Até R$ 50',
  'ate-100': 'Até R$ 100',
  criativos: 'Criativos',
};

/**
 * Configuração estrutural da vitrine comercial (4 itens por categoria, total 16 produtos).
 * Mantém 2 linhas por categoria no celular (2 colunas) e 1 linha por categoria no desktop (4 colunas).
 */
export const CATALOG_EXPANSION_PLAN = {
  currentPerCategory: 4,
  targetPerCategory: 4,
  plannedNewSlotsByCategory: {
    'ate-30': 0,
    'ate-50': 0,
    'ate-100': 0,
    criativos: 0,
  } as Readonly<Record<CatalogCategoryId, number>>,
} as const;

export const CATALOG_FILTERS: readonly CatalogFilterOption[] = [
  { id: 'all', label: 'Todos' },
  { id: 'ate-30', label: 'Até R$ 30' },
  { id: 'ate-50', label: 'Até R$ 50' },
  { id: 'ate-100', label: 'Até R$ 100' },
  { id: 'criativos', label: 'Criativos' },
];

/**
 * Catálogo centralizado de produtos individuais oficiais (16 itens, 4 por categoria).
 * Ordenados de forma visualmente equilibrada na aba "Todos", alternando faixas e tipos de presente.
 * Não inclua links de coleções aqui (as coleções ficam em src/config/affiliates.ts).
 *
 * Registro de permissões:
 * - Permissões comerciais de reprodução das 16 imagens fornecidas pelo proprietário não foram
 *   verificadas independentemente (marcadas como 'unverified-owner-authorized'); publicação
 *   pública autorizada expressamente pelo proprietário em 08/12/2026.
 */
export const CATALOG_PRODUCTS: readonly CatalogProduct[] = [
  // Linha 1 (desktop): Até R$ 30, Até R$ 50, Até R$ 100, Criativos
  {
    id: 'suporte',
    name: 'Suporte ajustável para celular e tablet',
    shortDescription: 'Prático para assistir a vídeos, estudar ou trabalhar.',
    category: 'ate-30',
    benefitBadge: 'Ajustável',
    affiliateUrl: 'https://meli.la/2GBbe5m',
    imageSrc: '/produtos/suporte.webp',
    imageAlt: 'Suporte ajustável para celular e tablet',
    imageWidth: 800,
    imageHeight: 800,
    imageFit: 'bleed',
    imagePermission: 'unverified-owner-authorized',
    visualKind: 'gift',
  },
  {
    id: 'luminaria',
    name: 'Luminária de mesa LED recarregável',
    shortDescription: 'Três tons de luz para deixar o ambiente aconchegante.',
    category: 'ate-50',
    benefitBadge: 'LED recarregável',
    affiliateUrl: 'https://meli.la/2iQaeNE',
    imageSrc: '/produtos/luminaria.webp',
    imageAlt: 'Luminária de mesa LED recarregável',
    imageWidth: 708,
    imageHeight: 697,
    imageFit: 'bleed',
    imagePermission: 'unverified-owner-authorized',
    visualKind: 'gift',
  },
  {
    id: 'cafeteira',
    name: 'Cafeteira prensa francesa 600 ml',
    shortDescription: 'Prepare café com praticidade e uma tampa de bambu.',
    category: 'ate-100',
    benefitBadge: 'Tampa de bambu',
    affiliateUrl: 'https://meli.la/2zJYYd6',
    imageSrc: '/produtos/cafeteira.webp',
    imageAlt: 'Cafeteira prensa francesa 600 ml',
    imageWidth: 755,
    imageHeight: 800,
    imageFit: 'studio',
    imagePermission: 'unverified-owner-authorized',
    visualKind: 'gift',
  },
  {
    id: 'cinema',
    name: 'Kit cinema personalizado',
    shortDescription: 'Almofada pipoqueira, balde e copo personalizados.',
    category: 'criativos',
    benefitBadge: 'Personalizável',
    affiliateUrl: 'https://meli.la/1TsaBkB',
    imageSrc: '/produtos/cinema.webp',
    imageAlt: 'Kit cinema personalizado com almofada, balde e copos',
    imageWidth: 600,
    imageHeight: 800,
    imageFit: 'scene',
    imagePermission: 'unverified-owner-authorized',
    visualKind: 'gift',
  },

  // Linha 2 (desktop): Até R$ 30, Até R$ 50, Até R$ 100, Criativos
  {
    id: 'caneca',
    name: 'Caneca personalizada de porcelana',
    shortDescription: 'Personalize com fotos, frases ou estampas.',
    category: 'ate-30',
    benefitBadge: 'Personalizável',
    affiliateUrl: 'https://meli.la/1DGnaJW',
    imageSrc: '/produtos/caneca.webp',
    imageAlt: 'Caneca personalizada de porcelana',
    imageWidth: 774,
    imageHeight: 683,
    imageFit: 'studio',
    imagePermission: 'unverified-owner-authorized',
    visualKind: 'mug',
  },
  {
    id: 'livro',
    name: 'A Psicologia Financeira',
    shortDescription: 'Uma leitura sobre dinheiro e comportamento.',
    category: 'ate-50',
    benefitBadge: 'Leitura prática',
    affiliateUrl: 'https://meli.la/2xrUstq',
    imageSrc: '/produtos/livro.webp',
    imageAlt: 'Livro A Psicologia Financeira',
    imageWidth: 477,
    imageHeight: 800,
    imageFit: 'studio',
    imagePermission: 'unverified-owner-authorized',
    visualKind: 'gift',
  },
  {
    id: 'jbl-t110',
    name: 'Fone de ouvido JBL T110',
    shortDescription: 'Fone com fio e microfone para músicas e chamadas. Conector de 3,5 mm.',
    category: 'ate-100',
    benefitBadge: 'Com microfone',
    affiliateUrl: 'https://meli.la/2FpsjWA',
    imageSrc: '/produtos/jbl-t110.webp',
    imageAlt: 'Fone de ouvido JBL T110 com fio e microfone',
    imageWidth: 1200,
    imageHeight: 906,
    imageFit: 'studio',
    imagePermission: 'unverified-owner-authorized',
    visualKind: 'gift',
  },
  {
    id: 'taco',
    name: 'Taco Gato Cabra Queijo Pizza 8-bit',
    shortDescription: 'Jogo de cartas rápido para amigos e família.',
    category: 'criativos',
    benefitBadge: 'Jogo em grupo',
    affiliateUrl: 'https://meli.la/1GNofBq',
    imageSrc: '/produtos/taco.webp',
    imageAlt: 'Jogo de cartas Taco Gato Cabra Queijo Pizza 8-bit',
    imageWidth: 542,
    imageHeight: 800,
    imageFit: 'studio',
    imagePermission: 'unverified-owner-authorized',
    visualKind: 'gift',
  },

  // Linha 3 (desktop): Até R$ 30, Até R$ 50, Até R$ 100, Criativos
  {
    id: 'copo',
    name: 'Copo térmico Anweller 360 ml',
    shortDescription: 'Copo de inox com tampa para bebidas quentes ou geladas.',
    category: 'ate-30',
    benefitBadge: 'Inox térmico',
    affiliateUrl: 'https://meli.la/1HEpx2e',
    imageSrc: '/produtos/copo.webp',
    imageAlt: 'Copo térmico Anweller 360 ml',
    imageWidth: 800,
    imageHeight: 800,
    imageFit: 'bleed',
    imagePermission: 'unverified-owner-authorized',
    visualKind: 'gift',
  },
  {
    id: 'acuse',
    name: 'Jogo de cartas Acuse!',
    shortDescription: 'Investigação e diversão entre amigos.',
    category: 'ate-50',
    benefitBadge: 'Jogo em grupo',
    affiliateUrl: 'https://meli.la/2wgp4mL',
    imageSrc: '/produtos/acuse.webp',
    imageAlt: 'Jogo de cartas Acuse!',
    imageWidth: 509,
    imageHeight: 800,
    imageFit: 'studio',
    imagePermission: 'unverified-owner-authorized',
    visualKind: 'gift',
  },
  {
    id: 'lenovo',
    name: 'Bolsa Lenovo T210 para notebook',
    shortDescription: 'Para transportar notebook de até 15,6 polegadas e acessórios.',
    category: 'ate-100',
    benefitBadge: 'Até 15,6 pol.',
    affiliateUrl: 'https://meli.la/2F8LJvB',
    imageSrc: '/produtos/lenovo.webp',
    imageAlt: 'Bolsa Lenovo T210 para notebook',
    imageWidth: 692,
    imageHeight: 688,
    imageFit: 'studio',
    imagePermission: 'unverified-owner-authorized',
    visualKind: 'gift',
  },
  {
    id: 'quebra-cabeca',
    name: 'Quebra-cabeça Era Uma Vez 1000 peças',
    shortDescription: 'Um desafio colorido para relaxar e montar em família.',
    category: 'criativos',
    benefitBadge: '1000 peças',
    affiliateUrl: 'https://meli.la/1v3pHSu',
    imageSrc: '/produtos/quebra-cabeca.webp',
    imageAlt: 'Quebra-cabeça Era Uma Vez 1000 peças',
    imageWidth: 574,
    imageHeight: 800,
    imageFit: 'studio',
    imagePermission: 'unverified-owner-authorized',
    visualKind: 'gift',
  },

  // Linha 4 (desktop): Até R$ 30, Até R$ 50, Até R$ 100, Criativos
  {
    id: 'porta-copos-bambu',
    name: 'Kit de 6 porta-copos de bambu',
    shortDescription: 'Apoios de bambu para copos e xícaras.',
    category: 'ate-30',
    benefitBadge: '6 peças',
    affiliateUrl: 'https://meli.la/1PxfmQX',
    imageSrc: '/produtos/porta-copos-bambu.webp',
    imageAlt: 'Kit de 6 porta-copos de bambu',
    imageWidth: 795,
    imageHeight: 800,
    imageFit: 'studio',
    imagePermission: 'unverified-owner-authorized',
    visualKind: 'gift',
  },
  {
    id: 'kit-ferramentas-46',
    name: 'Kit de ferramentas com 46 peças',
    shortDescription: 'Maleta com catraca, soquetes e bits para pequenos reparos.',
    category: 'ate-50',
    benefitBadge: '46 peças',
    affiliateUrl: 'https://meli.la/311zvCx',
    imageSrc: '/produtos/kit-ferramentas-46.webp',
    imageAlt: 'Kit de ferramentas com 46 peças em maleta',
    imageWidth: 800,
    imageHeight: 731,
    imageFit: 'studio',
    imagePermission: 'unverified-owner-authorized',
    visualKind: 'gift',
  },
  {
    id: 'caixa-som-sabala',
    name: 'Caixa de som Bluetooth Sabala DR-901',
    shortDescription: 'Caixa de som portátil com alça para ouvir músicas.',
    category: 'ate-100',
    benefitBadge: 'Bluetooth',
    affiliateUrl: 'https://meli.la/2QwZfj1',
    imageSrc: '/produtos/caixa-som-sabala.webp',
    imageAlt: 'Caixa de som Bluetooth Sabala DR-901 portátil',
    imageWidth: 800,
    imageHeight: 507,
    imageFit: 'studio',
    imagePermission: 'unverified-owner-authorized',
    visualKind: 'gift',
  },
  {
    id: 'mini-maquina-waffles',
    name: 'Mini máquina de waffles',
    shortDescription: 'Compacta para preparar waffles. Confira a voltagem (127 V).',
    category: 'criativos',
    benefitBadge: 'Antiaderente',
    affiliateUrl: 'https://meli.la/2nLt8Nx',
    imageSrc: '/produtos/mini-maquina-waffles.webp',
    imageAlt: 'Mini máquina de waffles compacta antiaderente',
    imageWidth: 800,
    imageHeight: 800,
    imageFit: 'bleed',
    imagePermission: 'unverified-owner-authorized',
    visualKind: 'gift',
  },
];

const ISO_DATE_REGEX = /^\d{4}-(?:0[1-9]|1[0-2])-(?:0[1-9]|[12]\d|3[01])$/;

export function isValidVerifiedDate(value: string | null | undefined): value is string {
  if (!value || !ISO_DATE_REGEX.test(value)) return false;
  const parts = value.split('-').map(Number);
  const year = parts[0];
  const month = parts[1];
  const day = parts[2];
  if (year === undefined || month === undefined || day === undefined) return false;
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

export function hasVerifiedPrice(
  product: Pick<CatalogProduct, 'priceBrl' | 'verifiedAt'>
): boolean {
  return (
    typeof product.priceBrl === 'number' &&
    Number.isFinite(product.priceBrl) &&
    product.priceBrl > 0 &&
    isValidVerifiedDate(product.verifiedAt)
  );
}

export function hasVerifiedRating(
  product: Pick<CatalogProduct, 'rating' | 'reviewCount' | 'verifiedAt'>
): boolean {
  return (
    typeof product.rating === 'number' &&
    Number.isFinite(product.rating) &&
    product.rating >= 0 &&
    product.rating <= 5 &&
    typeof product.reviewCount === 'number' &&
    Number.isInteger(product.reviewCount) &&
    product.reviewCount >= 1 &&
    isValidVerifiedDate(product.verifiedAt)
  );
}

export function formatPriceBrl(priceBrl: number): string {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format(priceBrl);
}

export function formatRatingScore(rating: number): string {
  return new Intl.NumberFormat('pt-BR', {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  }).format(rating);
}

export function formatReviewCount(reviewCount: number): string {
  const formatted = new Intl.NumberFormat('pt-BR').format(reviewCount);
  return reviewCount === 1 ? `${formatted} avaliação` : `${formatted} avaliações`;
}

export function formatVerifiedDate(isoDate: string): string {
  if (!isValidVerifiedDate(isoDate)) return '';
  const [year, month, day] = isoDate.split('-');
  return `${day}/${month}/${year}`;
}

export function getProductHighlightLabel(
  product: Pick<CatalogProduct, 'category' | 'highlight' | 'benefitBadge'>
): string {
  const badge = product.benefitBadge?.trim();
  if (badge) return badge;
  const trimmed = product.highlight?.trim();
  if (trimmed) return trimmed;
  return CATEGORY_DISPLAY_LABELS[product.category];
}

export function getCatalogCategoryCounts(): Record<CatalogCategoryId, number> {
  const counts: Record<CatalogCategoryId, number> = {
    'ate-30': 0,
    'ate-50': 0,
    'ate-100': 0,
    criativos: 0,
  };
  for (const product of getValidCatalogProducts('all')) {
    counts[product.category] += 1;
  }
  return counts;
}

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
