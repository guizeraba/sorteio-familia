import React from 'react';
import { SHOW_AFFILIATE_SLOTS } from '../config/features';

interface GiftIdeasSlotProps {
  /** Reserved for future contextual gift suggestions (never receives participant names) */
  placement: 'post-reveal';
}

/**
 * Reserved structural slot for future affiliate gift ideas (v3.1+).
 * Intentionally inactive in v3.0 (SHOW_AFFILIATE_SLOTS = false).
 * Future links must use rel="noopener noreferrer sponsored" and an explicit disclosure notice.
 */
export const GiftIdeasSlot: React.FC<GiftIdeasSlotProps> = () => {
  if (!SHOW_AFFILIATE_SLOTS) {
    return null;
  }

  return null;
};
