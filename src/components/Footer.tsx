import React from 'react';
import { ShieldCheck } from 'lucide-react';
import { APP_NAME, GA_TUTORIAIS_LABEL, GA_TUTORIAIS_URL } from '../config/features';

interface FooterProps {
  onOpenPrivacy: () => void;
}

export const Footer: React.FC<FooterProps> = ({ onOpenPrivacy }) => {
  return (
    <footer className="w-full max-w-2xl mt-9 pb-6 px-0 sm:px-2 text-center text-graphite-muted text-[11.5px] min-[360px]:text-xs sm:text-sm">
      <div className="flex flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-2.5">
        <span className="whitespace-nowrap">
          © {new Date().getFullYear()} {APP_NAME}
        </span>

        <span aria-hidden="true" className="hidden sm:inline text-gold">
          •
        </span>

        <div className="inline-flex items-center justify-center gap-1.5 min-[360px]:gap-2.5 whitespace-nowrap">
          <button
            type="button"
            onClick={onOpenPrivacy}
            className="inline-flex items-center gap-1 min-h-[44px] px-1 min-[360px]:px-1.5 text-graphite hover:text-pine font-semibold underline underline-offset-2 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pine rounded"
          >
            <ShieldCheck className="w-3.5 h-3.5 text-pine shrink-0" aria-hidden="true" />
            Política de Privacidade
          </button>

          <span aria-hidden="true" className="text-gold">
            •
          </span>

          <a
            href={GA_TUTORIAIS_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center min-h-[44px] px-1 text-graphite hover:text-wine font-semibold underline underline-offset-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-wine rounded"
          >
            {GA_TUTORIAIS_LABEL}
          </a>
        </div>
      </div>
    </footer>
  );
};
