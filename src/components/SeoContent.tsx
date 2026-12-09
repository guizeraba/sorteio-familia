import React from 'react';
import { ChevronDown, Gift, Lock, Send } from 'lucide-react';
import { areAffiliateOffersVisible } from '../config/affiliates';
import { PixSupportCard } from './PixSupportCard';

const FAQ_ITEMS = [
  {
    q: 'Como funciona o segredo dos links? É uma garantia técnica?',
    a: 'Não é uma garantia técnica de sigilo: a ferramenta substitui os papelzinhos tradicionais para grupos à distância, sem banco de dados. A lista mantém a ordem digitada para não estragar a surpresa, mas qualquer pessoa com acesso ao link pode abrir (ou inspecionar tecnicamente) o resultado. Por isso, o organizador não deve abrir links alheios e cada participante deve guardar seu link em privado até o dia da brincadeira.',
  },
  {
    q: 'Os nomes ficam salvos em algum servidor?',
    a: 'Não. Tudo é processado no seu próprio navegador, sem cadastro e sem banco de dados. Os nomes não são enviados ao servidor, analytics ou serviços de publicidade.',
  },
  {
    q: 'Como funciona o sorteio em ciclo único?',
    a: 'Todos entram em uma única corrente circular: ninguém tira a si mesmo e não acontecem duplas isoladas. Assim, na hora da festa, a revelação segue em sequência do primeiro ao último participante.',
  },
  {
    q: 'E se eu fechar a página antes de terminar de enviar os links?',
    a: 'O sorteio atual e suas marcações manuais de Enviado ficam salvos localmente no seu navegador, e você também pode salvar uma cópia do sorteio no próprio aparelho para recuperar depois.',
  },
  {
    q: 'Os links expiram ou podem ser bloqueados depois de enviados?',
    a: 'Como o site funciona sem banco de dados, os links não expiram automaticamente, não têm validação de autenticidade em servidor e não podem ser desativados à distância depois de compartilhados.',
  },
];

interface SeoContentProps {
  onOpenGifts?: () => void;
}

export const SeoContent: React.FC<SeoContentProps> = ({ onOpenGifts }) => {
  return (
    <section
      aria-label="Como funciona e perguntas frequentes"
      className="w-full max-w-[460px] mx-auto mt-10 space-y-8"
    >
      {/* Título livre no fundo marfim + 3 cartões independentes com ícones laterais */}
      <div>
        <h2 className="font-display text-[1.45rem] sm:text-[1.6rem] font-bold text-graphite text-center leading-[1.2] mb-5 px-2">
          Como fazer seu Amigo Secreto à distância
        </h2>

        <ol className="space-y-3.5">
          <li className="flex items-start gap-3.5 bg-white rounded-[22px] border border-ivory-border shadow-[0_6px_20px_rgba(32,42,37,0.05)] p-4 sm:p-5 text-left">
            <div className="w-11 h-11 rounded-2xl bg-wine-soft text-wine flex items-center justify-center shrink-0 mt-0.5">
              <Gift className="w-5 h-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h3 className="font-bold text-[15.5px] text-graphite leading-snug mb-1">
                1. Liste os nomes
              </h3>
              <p className="text-[13.5px] text-graphite-muted leading-[1.45]">
                Use primeiros nomes ou apelidos (de 2 a 100 pessoas), direto no navegador.
              </p>
            </div>
          </li>

          <li className="flex items-start gap-3.5 bg-white rounded-[22px] border border-ivory-border shadow-[0_6px_20px_rgba(32,42,37,0.05)] p-4 sm:p-5 text-left">
            <div className="w-11 h-11 rounded-2xl bg-pine-soft text-pine flex items-center justify-center shrink-0 mt-0.5">
              <Send className="w-5 h-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h3 className="font-bold text-[15.5px] text-graphite leading-snug mb-1">
                2. Envie no WhatsApp
              </h3>
              <p className="text-[13.5px] text-graphite-muted leading-[1.45]">
                Compartilhe cada link com mensagem pronta e marque manualmente quem já recebeu.
              </p>
            </div>
          </li>

          <li className="flex items-start gap-3.5 bg-white rounded-[22px] border border-ivory-border shadow-[0_6px_20px_rgba(32,42,37,0.05)] p-4 sm:p-5 text-left">
            <div className="w-11 h-11 rounded-2xl bg-gold-soft text-gold-deep flex items-center justify-center shrink-0 mt-0.5">
              <Lock className="w-5 h-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h3 className="font-bold text-[15.5px] text-graphite leading-snug mb-1">
                3. Abra a surpresa
              </h3>
              <p className="text-[13.5px] text-graphite-muted leading-[1.45]">
                Cada participante abre sua caixa de presente e vê ideias de presentes por faixa de
                valor.
              </p>
            </div>
          </li>
        </ol>
      </div>

      {/* Card único de Perguntas frequentes */}
      <div className="bg-white rounded-[26px] border border-ivory-border shadow-[0_10px_28px_rgba(32,42,37,0.06)] p-5 sm:p-6">
        <h2 className="font-display text-[1.4rem] sm:text-[1.5rem] font-bold text-graphite mb-3">
          Perguntas frequentes
        </h2>
        <div className="divide-y divide-ivory-border">
          {FAQ_ITEMS.map((item) => (
            <details key={item.q} className="group">
              <summary className="flex items-center justify-between gap-3 cursor-pointer list-none min-h-[48px] py-3.5 font-semibold text-[14.5px] text-graphite hover:text-pine leading-snug focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pine rounded">
                <span>{item.q}</span>
                <ChevronDown
                  className="w-4 h-4 text-graphite-muted shrink-0 transition-transform group-open:rotate-180"
                  aria-hidden="true"
                />
              </summary>
              <p className="pb-3.5 text-sm text-graphite-muted leading-relaxed pr-6">{item.a}</p>
            </details>
          ))}
        </div>
      </div>

      {/* Acesso discreto à página pública de sugestões de presentes */}
      {areAffiliateOffersVisible() && (
        <div className="flex justify-center">
          <a
            href="/presentes"
            onClick={(event) => {
              if (
                !onOpenGifts ||
                event.defaultPrevented ||
                event.button !== 0 ||
                event.metaKey ||
                event.ctrlKey ||
                event.shiftKey ||
                event.altKey
              ) {
                return;
              }
              event.preventDefault();
              onOpenGifts();
            }}
            className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2 rounded-full bg-white/85 hover:bg-white border border-ivory-border shadow-[0_3px_10px_rgba(32,42,37,0.04)] text-xs sm:text-[13px] font-semibold text-graphite hover:text-pine transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pine"
          >
            <Gift className="w-3.5 h-3.5 text-gold-deep shrink-0" aria-hidden="true" />
            Ver sugestões de presentes
          </a>
        </div>
      )}

      {/* Contribuição voluntária discreta via Pix */}
      <PixSupportCard placement="home" />
    </section>
  );
};
