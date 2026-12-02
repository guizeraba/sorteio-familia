import React from 'react';
import { Gift } from 'lucide-react';

interface ProductVisualProps {
  kind?: 'mug' | 'gift';
  label: string;
}

/**
 * Visual vetorial local limpo exibido enquanto não houver fotografia real autorizada
 * configurada em imageSrc no catálogo. Compatível com CSP estrita e sem assets externos.
 */
export const ProductVisual: React.FC<ProductVisualProps> = ({ kind = 'gift', label }) => {
  if (kind === 'mug') {
    return (
      <div
        role="img"
        aria-label={label}
        className="w-full h-full flex flex-col items-center justify-center gap-1 p-2 sm:p-3 bg-gradient-to-b from-[#FAF8F3] to-[#F1ECE2] relative"
      >
        <svg
          viewBox="0 0 180 140"
          className="w-full max-w-[120px] sm:max-w-[148px] flex-1 min-h-0 drop-shadow-[0_8px_14px_rgba(32,42,37,0.12)]"
          fill="none"
          aria-hidden="true"
        >
          {/* Sombra suave na base */}
          <ellipse cx="86" cy="122" rx="44" ry="8" fill="#DCD3C3" />

          {/* Alça da caneca */}
          <path
            d="M120 48H132C143 48 150 56 150 67V76C150 87 143 95 132 95H120"
            stroke="#FFFFFF"
            strokeWidth="12"
            strokeLinecap="round"
          />
          <path
            d="M120 48H132C143 48 150 56 150 67V76C150 87 143 95 132 95H120"
            stroke="#E3D9C7"
            strokeWidth="2"
            strokeLinecap="round"
          />

          {/* Corpo da caneca de porcelana */}
          <rect
            x="46"
            y="34"
            width="76"
            height="84"
            rx="16"
            fill="#FFFFFF"
            stroke="#E3D9C7"
            strokeWidth="2"
          />

          {/* Borda superior interna */}
          <ellipse cx="84" cy="36" rx="35" ry="6" fill="#F4EFE6" stroke="#E3D9C7" strokeWidth="1.5" />

          {/* Detalhe natalino delicado na estampa */}
          <rect x="65" y="56" width="38" height="38" rx="10" fill="#FBF2F3" stroke="#E8CDD1" strokeWidth="1.5" />
          <rect x="75" y="69" width="18" height="14" rx="2.5" fill="#991F32" />
          <rect x="73" y="65" width="22" height="5" rx="2" fill="#D8B66D" />
          <rect x="82.5" y="65" width="3" height="18" fill="#17543B" />
          <path
            d="M84 65C81.5 61 77 61 77 63.5C77 65 80 65.5 84 65ZM84 65C86.5 61 91 61 91 63.5C91 65 88 65.5 84 65Z"
            fill="#D8B66D"
          />

          {/* Brilho sutil da porcelana */}
          <rect x="53" y="47" width="4" height="56" rx="2" fill="#FAF7F0" />
        </svg>

        <span className="shrink-0 whitespace-nowrap px-2 py-0.5 rounded-full bg-white/90 border border-ivory-border text-[10px] font-medium text-graphite-muted">
          Imagem ilustrativa
        </span>
      </div>
    );
  }

  return (
    <div
      role="img"
      aria-label={label}
      className="w-full h-full flex flex-col items-center justify-center gap-2 p-4 bg-gradient-to-b from-[#FAF8F3] to-[#F1ECE2]"
    >
      <div className="w-14 h-14 rounded-2xl bg-gold-soft border border-gold/40 text-gold-deep flex items-center justify-center">
        <Gift className="w-7 h-7" aria-hidden="true" />
      </div>
      <span className="px-2.5 py-0.5 rounded-full bg-white/90 border border-ivory-border text-[10.5px] font-medium text-graphite-muted">
        Imagem ilustrativa
      </span>
    </div>
  );
};
