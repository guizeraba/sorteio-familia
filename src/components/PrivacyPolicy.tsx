import React from 'react';
import { ArrowLeft, ShieldCheck } from 'lucide-react';

interface PrivacyPolicyProps {
  onBack: () => void;
}

export const PrivacyPolicy: React.FC<PrivacyPolicyProps> = ({ onBack }) => {
  return (
    <article className="w-full bg-white rounded-3xl shadow-[0_14px_38px_rgba(32,42,37,0.08)] border border-ivory-border overflow-hidden animate-fade-in">
      <div aria-hidden="true" className="h-1.5 w-full bg-gradient-to-r from-pine via-gold to-wine" />

      <div className="p-6 sm:p-8 space-y-6">
        <div className="flex items-center justify-between gap-3 border-b border-ivory-border pb-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-pine-soft text-pine flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5" aria-hidden="true" />
            </div>
            <div>
              <h1 className="font-display text-xl sm:text-2xl font-bold text-graphite">
                Política de Privacidade
              </h1>
              <p className="text-xs text-graphite-muted">Amigo Secreto Festivo — Versão 3.0</p>
            </div>
          </div>

          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] rounded-xl text-sm font-semibold text-graphite bg-ivory border border-ivory-border hover:bg-gold-soft/60 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pine"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            Voltar
          </button>
        </div>

        <div className="space-y-5 text-sm text-graphite leading-relaxed">
          <section className="space-y-1.5">
            <h2 className="font-display text-base font-bold text-pine">
              1. Quais informações são usadas
            </h2>
            <p>
              O <strong>Amigo Secreto Festivo</strong> funciona sem cadastro, login, e-mail,
              telefone ou documentos. Guardamos temporariamente apenas os nomes ou apelidos
              digitados pelo organizador e, quando preenchido, o nome opcional do evento.
            </p>
            <p className="text-graphite-muted">
              <strong>Recomendação importante:</strong> use apenas primeiros nomes ou apelidos (por
              exemplo, &ldquo;Maria&rdquo;, &ldquo;Tia Ana&rdquo;, &ldquo;Pedrinho&rdquo;). Não
              insira sobrenome completo, CPF, telefone, endereço ou outros dados pessoais
              desnecessários.
            </p>
          </section>

          <section className="space-y-1.5">
            <h2 className="font-display text-base font-bold text-pine">
              2. Finalidade e proibição de uso publicitário
            </h2>
            <p>
              Os nomes informados servem exclusivamente para realizar o sorteio e permitir que cada
              participante descubra quem tirou.{' '}
              <strong>
                Não utilizamos dados dos sorteios para publicidade, anúncios direcionados,
                perfilamento ou compartilhamento comercial.
              </strong>
            </p>
          </section>

          <section className="space-y-1.5">
            <h2 className="font-display text-base font-bold text-pine">
              3. Medidas técnicas de proteção (sem promessas absolutas)
            </h2>
            <p>
              Adotamos medidas técnicas proporcionais para reduzir riscos de acesso indevido: cada
              link usa um código aleatório opaco no fragmento da URL (após <code>#</code>), os
              códigos são indexados no banco apenas por hash criptográfico (SHA-256), os nomes ficam
              cifrados em repouso (AES-256-GCM com nonces únicos) e o nome sorteado só é consultado
              no servidor quando o participante toca na caixa de presente.
            </p>
            <p className="text-graphite-muted">
              Nenhum sistema conectado à internet é absolutamente imune a falhas ou incidentes.
              Além disso, quem tiver acesso físico ou digital ao link individual de outra pessoa
              poderá abrir o resultado dela — por isso, compartilhe cada endereço de forma privada.
            </p>
          </section>

          <section className="space-y-1.5">
            <h2 className="font-display text-base font-bold text-pine">
              4. Retenção, exclusão imediata e backups técnicos
            </h2>
            <p>
              O organizador escolhe a validade do sorteio entre <strong>15, 30 ou 60 dias</strong>{' '}
              (padrão de 30 dias). Após o vencimento, os links param de responder e os registros são
              apagados por rotina automática diária.
            </p>
            <p>
              Também é possível excluir o sorteio antes do prazo pelo botão{' '}
              <strong>Excluir sorteio agora</strong> (disponível na tela de resultados ou pelo link
              de recuperação), desativando todos os links imediatamente.
            </p>
            <p className="text-graphite-muted">
              A infraestrutura de banco de dados (Cloudflare D1) mantém recuperação pontual técnica
              (<em>Time Travel</em>) por até <strong>7 dias</strong> para continuidade operacional.
              Esses backups técnicos guardam os dados já cifrados e expiram automaticamente conforme
              o ciclo da plataforma.
            </p>
          </section>

          <section className="space-y-1.5">
            <h2 className="font-display text-base font-bold text-pine">
              5. Armazenamento local, métricas e links antigos
            </h2>
            <p>
              No navegador do organizador, salvamos localmente (<code>localStorage</code>) o atalho
              de recuperação do sorteio atual e as marcações manuais de <em>Enviado</em>. Você pode
              apagar esses dados locais a qualquer momento clicando em{' '}
              <strong>Fazer novo sorteio</strong> ou <strong>Excluir sorteio agora</strong>.
            </p>
            <p>
              Registramos apenas contadores diários agregados de uso (sorteios criados, total de
              participantes, aberturas, recuperações e exclusões), sem nomes, resultados ou tokens.
              Links criados em versões anteriores (<code>#/?secret=</code>) continuam abrindo apenas
              por compatibilidade no navegador e não contam com as proteções de servidor da v3.0.
            </p>
          </section>

          <section className="space-y-2 bg-ivory border border-ivory-border rounded-2xl p-4">
            <h2 className="font-display text-base font-bold text-wine">
              6. Informações de conformidade LGPD (em preparação para publicação)
            </h2>
            <p className="text-xs sm:text-sm text-graphite-muted">
              Antes da publicação oficial desta versão, o responsável pelo serviço deverá publicar e
              confirmar formalmente os itens de governança previstos na Lei Geral de Proteção de
              Dados (Lei nº 13.709/2018):
            </p>
            <ul className="list-disc pl-5 space-y-1 text-xs sm:text-sm text-graphite">
              <li>
                <strong>Controlador dos dados:</strong> identificação formal do responsável pelo
                tratamento (pendente de definição antes do lançamento público).
              </li>
              <li>
                <strong>Canal de contato / Encarregado (DPO):</strong> canal oficial para solicitações
                e dúvidas sobre privacidade (pendente de definição antes do lançamento público).
              </li>
              <li>
                <strong>Base legal (art. 7º):</strong> confirmação formal da hipótese legal aplicável
                ao funcionamento temporário do sorteio.
              </li>
              <li>
                <strong>Direitos dos titulares (art. 18):</strong> além da exclusão direta pelo
                organizador, definição do fluxo de atendimento para pedidos de confirmação, acesso ou
                eliminação.
              </li>
              <li>
                <strong>Transferência internacional de dados (arts. 33–36):</strong> a hospedagem em
                infraestrutura global Cloudflare (Workers e D1) pode envolver processamento fora do
                Brasil, exigindo revisão contratual e dos mecanismos de transferência da operadora
                antes da entrada em produção.
              </li>
            </ul>
          </section>
        </div>
      </div>
    </article>
  );
};
