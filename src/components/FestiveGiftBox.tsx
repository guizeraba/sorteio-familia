import React from 'react';

interface FestiveGiftBoxProps {
  isOpening: boolean;
}

/**
 * Ilustração vetorial original de caixa de presente natalina com tampa separada,
 * laço dourado escultural e animação suave de abertura (respeitando prefers-reduced-motion).
 */
export const FestiveGiftBox: React.FC<FestiveGiftBoxProps> = ({ isOpening }) => {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 220 210"
      fill="none"
      aria-hidden="true"
      className={`w-44 h-44 sm:w-48 sm:h-48 overflow-visible ${!isOpening ? 'gift-float' : ''}`}
    >
      <defs>
        <linearGradient id="boxBodyGrad" x1="48" y1="90" x2="172" y2="180" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#1D6648" />
          <stop offset="65%" stopColor="#17543B" />
          <stop offset="100%" stopColor="#103D2A" />
        </linearGradient>
        <linearGradient id="lidGrad" x1="38" y1="68" x2="182" y2="104" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#AD253B" />
          <stop offset="60%" stopColor="#991F32" />
          <stop offset="100%" stopColor="#771525" />
        </linearGradient>
        <linearGradient id="goldRibbonGrad" x1="94" y1="44" x2="126" y2="180" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#F3DFAC" />
          <stop offset="50%" stopColor="#D8B66D" />
          <stop offset="100%" stopColor="#B69042" />
        </linearGradient>
        <radialGradient id="openGlowGrad" cx="50%" cy="55%" r="50%">
          <stop offset="0%" stopColor="#FFF5D6" stopOpacity="0.95" />
          <stop offset="45%" stopColor="#D8B66D" stopOpacity="0.65" />
          <stop offset="100%" stopColor="#D8B66D" stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* Sombra suave no apoio */}
      <ellipse cx="110" cy="187" rx="64" ry="11" fill="#202A25" fillOpacity="0.11" />

      {/* Estrelas sutis de destaque */}
      <path
        className="gift-star"
        d="M34 62L36.2 67.8L42 70L36.2 72.2L34 78L31.8 72.2L26 70L31.8 67.8L34 62Z"
        fill="#D8B66D"
      />
      <path
        className="gift-star"
        style={{ animationDelay: '0.9s' }}
        d="M188 52L189.7 56.3L194 58L189.7 59.7L188 64L186.3 59.7L182 58L186.3 56.3L188 52Z"
        fill="#991F32"
        fillOpacity="0.7"
      />
      <circle cx="182" cy="126" r="3" fill="#D8B66D" fillOpacity="0.7" />
      <circle cx="38" cy="134" r="2.5" fill="#17543B" fillOpacity="0.35" />

      {/* Halo dourado que emerge ao abrir a tampa */}
      <ellipse
        cx="110"
        cy="92"
        rx="58"
        ry="34"
        fill="url(#openGlowGrad)"
        className={isOpening ? 'gift-glow-opening' : 'opacity-0'}
      />

      {/* Interior escuro da caixa visível quando a tampa sobe */}
      <rect x="52" y="92" width="116" height="14" rx="4" fill="#0D2F21" />

      {/* Corpo da caixa (Verde Pinheiro) */}
      <rect x="50" y="96" width="120" height="84" rx="12" fill="url(#boxBodyGrad)" />
      {/* Sombra interna sob a tampa */}
      <rect x="50" y="96" width="120" height="10" fill="#0B2A1E" fillOpacity="0.35" />
      {/* Brilho lateral discreto */}
      <rect x="56" y="108" width="6" height="62" rx="3" fill="#FAF7F0" fillOpacity="0.1" />

      {/* Fita horizontal sutil */}
      <rect x="50" y="132" width="120" height="12" fill="url(#goldRibbonGrad)" fillOpacity="0.28" />
      {/* Fita vertical dourada principal */}
      <rect x="98" y="96" width="24" height="84" fill="url(#goldRibbonGrad)" />
      {/* Costura fina da fita */}
      <line x1="102" y1="98" x2="102" y2="178" stroke="#FAF7F0" strokeOpacity="0.45" strokeWidth="1" />
      <line x1="118" y1="98" x2="118" y2="178" stroke="#8C6A24" strokeOpacity="0.35" strokeWidth="1" />

      {/* Grupo animado da tampa + laço */}
      <g className={`gift-lid ${isOpening ? 'gift-lid-opening' : ''}`}>
        {/* Pontas da fita sob o laço */}
        <path
          d="M104 74L84 90L94 92L108 79Z"
          fill="#B69042"
        />
        <path
          d="M116 74L136 90L126 92L112 79Z"
          fill="#B69042"
        />

        {/* Tampa Vermelho Vinho */}
        <rect x="40" y="72" width="140" height="28" rx="9" fill="url(#lidGrad)" />
        {/* Filete superior dourado na tampa */}
        <rect x="45" y="76" width="130" height="2" rx="1" fill="#F3DFAC" fillOpacity="0.35" />
        {/* Faixa vertical dourada na tampa */}
        <rect x="97" y="72" width="26" height="28" fill="url(#goldRibbonGrad)" />

        {/* Laço esquerdo dourado */}
        <path
          d="M108 72C97 44 65 40 62 56C59.5 69 78 73 108 72Z"
          fill="url(#goldRibbonGrad)"
          stroke="#9A762F"
          strokeWidth="1.5"
        />
        <path
          d="M101 69C92 54 74 52 72 59C70.5 64.5 82 68 101 69Z"
          fill="#991F32"
          fillOpacity="0.22"
        />

        {/* Laço direito dourado */}
        <path
          d="M112 72C123 44 155 40 158 56C160.5 69 142 73 112 72Z"
          fill="url(#goldRibbonGrad)"
          stroke="#9A762F"
          strokeWidth="1.5"
        />
        <path
          d="M119 69C128 54 146 52 148 59C149.5 64.5 138 68 119 69Z"
          fill="#991F32"
          fillOpacity="0.22"
        />

        {/* Nó central do laço */}
        <rect
          x="101"
          y="62"
          width="18"
          height="14"
          rx="6"
          fill="#F3DFAC"
          stroke="#9A762F"
          strokeWidth="1.5"
        />
      </g>
    </svg>
  );
};
