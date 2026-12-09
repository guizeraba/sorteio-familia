import React from 'react';
import { ArrowLeft, Mail, ShieldCheck } from 'lucide-react';
import { CONTACT_EMAIL, PUBLIC_IDENTITY } from '../config/features';

interface PrivacyPolicyProps {
  onBack: () => void;
}

export const PrivacyPolicy: React.FC<PrivacyPolicyProps> = ({ onBack }) => {
  return (
    <article className="w-full bg-white rounded-3xl shadow-[0_14px_38px_rgba(32,42,37,0.08)] border border-ivory-border overflow-hidden animate-fade-in">
      <div aria-hidden="true" className="h-1.5 w-full bg-gradient-to-r from-pine via-gold to-wine" />

      <div className="p-5 sm:p-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-ivory-border pb-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-pine-soft text-pine flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h1 className="font-display text-xl sm:text-2xl font-bold text-graphite break-words">
                Política de Privacidade
              </h1>
              <p className="text-xs text-graphite-muted">
                Amigo Secreto Festivo • {PUBLIC_IDENTITY}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onBack}
            className="self-start sm:self-auto inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[44px] rounded-xl text-sm font-semibold text-graphite bg-ivory border border-ivory-border hover:bg-gold-soft/60 transition-colors shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pine"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            Voltar
          </button>
        </div>

        <div className="space-y-5 text-sm text-graphite leading-relaxed">
          <section className="space-y-1.5">
            <h2 className="font-display text-base font-bold text-pine">
              1. Como a ferramenta funciona
            </h2>
            <p>
              O <strong>Amigo Secreto Festivo</strong> funciona inteiramente no navegador do seu
              dispositivo. Não exigimos cadastro, login, e-mail, telefone ou documentos, e{' '}
              <strong>
                não armazenamos nem transmitimos nomes, participantes ou resultados dos sorteios
                para servidores ou bancos de dados.
              </strong>
            </p>
            <p className="text-graphite-muted">
              <strong>Recomendação:</strong> use apenas primeiros nomes ou apelidos (como
              &ldquo;Maria&rdquo;, &ldquo;Tia Ana&rdquo; ou &ldquo;Pedrinho&rdquo;). Não insira
              sobrenome completo, CPF, telefone, e-mail ou outros dados pessoais desnecessários.
            </p>
          </section>

          <section className="space-y-1.5">
            <h2 className="font-display text-base font-bold text-pine">
              2. Como os links funcionam e suas limitações reais
            </h2>
            <p>
              Cada link individual carrega os dados do par codificados no fragmento da URL (a parte
              após <code>#</code>). Os navegadores não enviam esse fragmento ao servidor de
              hospedagem ao abrir a página, o que evita o registro dos nomes em logs do servidor.
            </p>
            <p className="text-graphite-muted">
              <strong>Transparência sobre limitações sem servidor:</strong>
            </p>
            <ul className="list-disc pl-5 space-y-1 text-graphite-muted">
              <li>
                <strong>Sigilo técnico:</strong> a codificação do link evita leitura acidental, mas
                não substitui criptografia com segredo em servidor; alguém com conhecimento técnico
                que inspecione o link pode decodificá-lo.
              </li>
              <li>
                <strong>Sem expiração ou revogação remota:</strong> por não existir banco de dados,
                os links não expiram automaticamente e não podem ser desativados à distância depois
                de enviados.
              </li>
              <li>
                <strong>Autenticidade:</strong> links estáticos não passam por verificação em
                servidor; confie apenas em links enviados pelo organizador do seu grupo.
              </li>
              <li>
                <strong>Links antigos:</strong> endereços de versões anteriores (<code>#/?secret=</code>)
                continuam abrindo apenas por compatibilidade no navegador, com as mesmas limitações.
              </li>
            </ul>
          </section>

          <section className="space-y-1.5">
            <h2 className="font-display text-base font-bold text-pine">
              3. Backup e armazenamento no seu dispositivo
            </h2>
            <p>
              Para ajudar o organizador a não perder a lista caso feche a página, salvamos o sorteio
              atual e as marcações manuais de <em>Enviado</em> exclusivamente no{' '}
              <code>localStorage</code> do seu navegador. Você também pode salvar ou recuperar uma
              cópia do sorteio localmente no seu aparelho.
            </p>
            <p className="text-graphite-muted">
              Esses dados permanecem sob seu controle e podem ser removidos a qualquer momento pelo
              botão <strong>Apagar deste navegador</strong> ou limpando os dados do navegador.
            </p>
          </section>

          <section className="space-y-1.5">
            <h2 className="font-display text-base font-bold text-pine">
              4. Métricas de visitas, vitrine e publicidade
            </h2>
            <p>
              <strong>
                Os nomes, títulos e resultados dos sorteios nunca são enviados para serviços de
                analytics, métricas ou publicidade.
              </strong>{' '}
              Utilizamos o Cloudflare Web Analytics para contabilizar apenas métricas agregadas de
              visitas e desempenho das páginas, sem cookies de rastreamento e sem coletar nomes,
              resultados ou o fragmento <code>#</code> dos links.
            </p>
            <p>
              Na página pública de sugestões de presentes (<code>/presentes</code>) e na seção
              opcional de apoio via Pix, podemos registrar exclusivamente eventos agregados e
              anônimos (visualizações da vitrine, origem genérica do acesso à vitrine, cliques em
              produtos e coleções por categoria, abertura da chave Pix e cópia da chave) por meio de
              Cloudflare Pages Functions e Workers Analytics Engine. A infraestrutura de rede da
              Cloudflare processa tecnicamente dados de conexão (como endereço IP) apenas para
              entrega segura das páginas e proteção de rede, mas a nossa aplicação valida cada
              evento por lista restrita no servidor e{' '}
              <strong>
                não grava cookies, endereços IP, identificadores pessoais, dados bancários, valores
                de pagamento, nomes, resultados ou fragmentos privados dos links
              </strong>{' '}
              nos registros de métricas. Os dados agregados ficam acessíveis apenas de forma privada
              na conta do responsável, sem nenhum painel ou consulta pública.
            </p>
            <p>
              A vitrine pública de sugestões de presentes por faixa de valor contém links de
              afiliados e aviso claro de publicidade, sem utilizar ou transmitir nenhum dado do seu
              sorteio.
            </p>
          </section>

          <section className="space-y-2 bg-ivory border border-ivory-border rounded-2xl p-4">
            <h2 className="font-display text-base font-bold text-wine">5. Responsável e contato</h2>
            <p className="text-sm text-graphite">
              Projeto mantido por <strong>{PUBLIC_IDENTITY}</strong>. Em caso de dúvidas sobre esta
              política ou sobre o funcionamento da ferramenta, entre em contato pelo e-mail:
            </p>
            <a
              href={`mailto:${CONTACT_EMAIL}`}
              className="inline-flex items-center gap-2 font-semibold text-pine hover:text-pine-dark underline underline-offset-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pine rounded"
            >
              <Mail className="w-4 h-4 shrink-0" aria-hidden="true" />
              {CONTACT_EMAIL}
            </a>
          </section>
        </div>
      </div>
    </article>
  );
};
