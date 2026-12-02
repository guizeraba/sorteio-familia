import React from 'react';

interface BrandMarkProps {
  className?: string;
}

/**
 * Símbolo original do Amigo Secreto Festivo:
 * Selo vinho com moldura dourada, caixa estilizada em marfim, fita verde pinheiro e estrela festiva.
 */
export const BrandMark: React.FC<BrandMarkProps> = ({ className = 'w-11 h-11' }) => {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      {/* Medalhão principal vinho */}
      <rect x="2" y="2" width="60" height="60" rx="18" fill="#991F32" />
      {/* Moldura interna dourada */}
      <rect
        x="6.5"
        y="6.5"
        width="51"
        height="51"
        rx="14"
        stroke="#D8B66D"
        strokeWidth="1.5"
        strokeOpacity="0.8"
      />
      {/* Estrela festiva no topo */}
      <path
        d="M32 10.5L33.4 14.1L37 15.5L33.4 16.9L32 20.5L30.6 16.9L27 15.5L30.6 14.1L32 10.5Z"
        fill="#D8B66D"
      />
      {/* Corpo da caixa em marfim */}
      <rect x="17" y="30" width="30" height="20" rx="3.5" fill="#FAF7F0" />
      {/* Tampa da caixa */}
      <rect x="14.5" y="24" width="35" height="7" rx="2.5" fill="#D8B66D" />
      {/* Fita vertical verde pinheiro */}
      <rect x="29" y="24" width="6" height="26" fill="#17543B" />
      {/* Fita horizontal sutil */}
      <rect x="17" y="37" width="30" height="3.5" fill="#17543B" fillOpacity="0.22" />
      {/* Laço minimalista dourado */}
      <path
        d="M31.5 24C29.5 19.8 23.2 19 22 21.8C21.1 23.9 25.5 24.4 31.5 24Z"
        fill="#FAF7F0"
        stroke="#D8B66D"
        strokeWidth="1.4"
      />
      <path
        d="M32.5 24C34.5 19.8 40.8 19 42 21.8C42.9 23.9 38.5 24.4 32.5 24Z"
        fill="#FAF7F0"
        stroke="#D8B66D"
        strokeWidth="1.4"
      />
      <circle cx="32" cy="24" r="2.2" fill="#991F32" stroke="#D8B66D" strokeWidth="1.2" />
    </svg>
  );
};
