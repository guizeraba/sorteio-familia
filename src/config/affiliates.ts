export type GiftCategoryId = 'ate-30' | 'ate-50' | 'ate-100' | 'criativos';

export interface GiftOfferCategory {
  id: GiftCategoryId;
  label: string;
  url: string;
}

/**
 * Ativação pública das ofertas de afiliado.
 * Ativada após cadastro oficial do endereço no perfil de afiliados do Mercado Livre.
 */
export const PUBLIC_AFFILIATE_OFFERS_ENABLED = true;

/**
 * Aviso obrigatório de publicidade e variação de preço/disponibilidade.
 */
export const AFFILIATE_ADVERTISING_NOTICE =
  'Publicidade: podemos receber uma comissão pelas compras realizadas por esses links.';
export const AFFILIATE_PRICE_DISCLAIMER =
  'Preços e disponibilidade podem variar no site do parceiro.';

/**
 * Disponibiliza as ofertas automaticamente apenas para avaliação local (localhost / 127.0.0.1),
 * mantendo a ativação pública bloqueada enquanto PUBLIC_AFFILIATE_OFFERS_ENABLED for false.
 */
export function areAffiliateOffersVisible(hostname?: string): boolean {
  if (PUBLIC_AFFILIATE_OFFERS_ENABLED) return true;
  const host =
    hostname ?? (typeof window !== 'undefined' ? window.location.hostname : '');
  return host === '127.0.0.1' || host === 'localhost';
}

export const GIFT_CATEGORIES: readonly GiftOfferCategory[] = [
  {
    id: 'ate-30',
    label: 'Até R$ 30',
    url: 'https://meli.la/1rPNCfh',
  },
  {
    id: 'ate-50',
    label: 'Até R$ 50',
    url: 'https://meli.la/2hznpLA',
  },
  {
    id: 'ate-100',
    label: 'Até R$ 100',
    url: 'https://meli.la/1vGL2jj',
  },
  {
    id: 'criativos',
    label: 'Presentes Criativos',
    url: 'https://meli.la/1eSDfjq',
  },
];

const BLOCKED_HOSTS_REGEX =
  /^(localhost|127\.0\.0\.1|0\.0\.0\.0|\[::1\]|.*\.local|.*\.internal)$/i;

export function isValidAffiliateUrl(url: string | null | undefined): url is string {
  if (!url || url.length > 2048) return false;
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== 'https:') return false;
    if (parsed.username || parsed.password) return false;
    if (!parsed.hostname.includes('.') || BLOCKED_HOSTS_REGEX.test(parsed.hostname)) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}
