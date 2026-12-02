import React from 'react';
import { ChevronDown, Gift, Lock, Send } from 'lucide-react';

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

export const SeoContent: React.FC = () => {
  return (
    <section
      aria-label="Como funciona e perguntas frequentes"
      className="w-full max-w-2xl mt-7 space-y-5"
    >
      <div className="bg-white/90 rounded-3xl border border-ivory-border p-5 sm:p-6 shadow-[0_6px_20px_rgba(32,42,37,0.04)]">
        <h2 className="font-display text-lg font-bold text-graphite text-center mb-4">
          Como fazer seu Amigo Secreto à distância
        </h2>
        <ol className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 text-sm">
          <li className="flex flex-col items-center text-center p-3.5 rounded-2xl bg-ivory/80 border border-ivory-border/70">
            <div className="w-9 h-9 rounded-full bg-wine-soft text-wine flex items-center justify-center mb-2">
              <Gift className="w-4 h-4" aria-hidden="true" />
            </div>
            <h3 className="font-bold text-graphite mb-1">1. Liste os nomes</h3>
            <p className="text-graphite-muted text-xs leading-relaxed">
              Use primeiros nomes ou apelidos (de 2 a 100 pessoas), direto no navegador.
            </p>
          </li>
          <li className="flex flex-col items-center text-center p-3.5 rounded-2xl bg-ivory/80 border border-ivory-border/70">
            <div className="w-9 h-9 rounded-full bg-pine-soft text-pine flex items-center justify-center mb-2">
              <Send className="w-4 h-4" aria-hidden="true" />
            </div>
            <h3 className="font-bold text-graphite mb-1">2. Envie no WhatsApp</h3>
            <p className="text-graphite-muted text-xs leading-relaxed">
              Compartilhe cada link com mensagem pronta e marque manualmente quem já recebeu.
            </p>
          </li>
          <li className="flex flex-col items-center text-center p-3.5 rounded-2xl bg-ivory/80 border border-ivory-border/70">
            <div className="w-9 h-9 rounded-full bg-gold-soft text-gold-deep flex items-center justify-center mb-2">
              <Lock className="w-4 h-4" aria-hidden="true" />
            </div>
            <h3 className="font-bold text-graphite mb-1">3. Abra a surpresa</h3>
            <p className="text-graphite-muted text-xs leading-relaxed">
              Cada participante abre sua caixa de presente e vê ideias de presentes por faixa de
              valor.
            </p>
          </li>
        </ol>
      </div>

      <div className="bg-white/90 rounded-3xl border border-ivory-border p-5 sm:p-6 shadow-[0_6px_20px_rgba(32,42,37,0.04)]">
        <h2 className="font-display text-lg font-bold text-graphite mb-3">Perguntas frequentes</h2>
        <div className="divide-y divide-ivory-border">
          {FAQ_ITEMS.map((item) => (
            <details key={item.q} className="group py-3 first:pt-1 last:pb-1">
              <summary className="flex items-center justify-between gap-3 cursor-pointer list-none font-semibold text-sm text-graphite hover:text-pine focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pine rounded py-0.5">
                <span>{item.q}</span>
                <ChevronDown
                  className="w-4 h-4 text-graphite-muted shrink-0 transition-transform group-open:rotate-180"
                  aria-hidden="true"
                />
              </summary>
              <p className="mt-2 text-sm text-graphite-muted leading-relaxed pr-6">{item.a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
};
