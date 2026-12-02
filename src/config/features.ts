import type { AllowedTtlDays } from '@shared/types';

export const APP_NAME = 'Amigo Secreto Festivo';
export const APP_VERSION = '3.0.0';

/**
 * Affiliate monetization feature flag — intentionally disabled in v3.0.
 * When enabled in a future release, GiftIdeasSlot renders curated gift links
 * with rel="noopener noreferrer sponsored" and an explicit disclosure notice.
 */
export const SHOW_AFFILIATE_SLOTS = false;

export const GA_TUTORIAIS_LABEL = 'GA Tutoriais';
export const GA_TUTORIAIS_URL = 'https://www.youtube.com/@gatutoriais2';

export const TTL_OPTIONS: readonly { value: AllowedTtlDays; label: string }[] = [
  { value: 15, label: '15 dias' },
  { value: 30, label: '30 dias (padrão)' },
  { value: 60, label: '60 dias' },
];
