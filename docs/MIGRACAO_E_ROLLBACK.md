# Hospedagem Estática na Cloudflare Pages, Métricas e Migração

## 1. Hospedagem Gratuita na Cloudflare Pages (Zero Backend)

A versão `v3-static` gera apenas arquivos estáticos em `dist/` (sem Workers, sem D1, sem Cron e sem variáveis secretas).

- **Build command:** `npm run build`
- **Build output directory:** `dist`
- **Cabeçalhos de segurança e cache:** aplicados automaticamente via `public/_headers` (copiado para `dist/_headers`), incluindo CSP restritiva, `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer` e cache imutável em `/assets/*`.
- **Cotas Cloudflare Pages Free:** requisições estáticas e largura de banda **ilimitadas**, com permissão para uso comercial futuro (ex.: ativação de afiliados quando autorizada).

## 2. Métricas de Visitas Sem Dados dos Sorteios

- No painel do projeto na Cloudflare Pages, é possível ativar **Cloudflare Web Analytics** (gratuito e sem cookies) com 1 clique.
- Enquanto o analytics permanecer desativado, o arquivo `public/_headers` mantém `script-src 'self'` e `connect-src 'self'` sem origens externas. Ao ativar o Cloudflare Web Analytics em produção, basta acrescentar `https://static.cloudflareinsights.com` em `script-src` e `https://cloudflareinsights.com` em `connect-src`.
- Como os links individuais usam exclusivamente o fragmento `#` (`#/r/...` e `#/?secret=...`), os nomes e resultados dos sorteios **nunca** são enviados ao servidor nem registrados nas métricas de acesso.

## 3. Transição da Vercel (v2.2) e Preservação de Links Antigos

- A branch `main` (v2.2) e a versão publicada em `https://meu-amigo-secreto-facil.vercel.app/` permanecem intactas até sua aprovação final.
- A versão `v3-static` mantém compatibilidade integral de leitura para links antigos (`#/?secret=...`) com validação estrita contra payloads malformados.
- Caso decida redirecionar o endereço antigo da Vercel no futuro, um redirecionamento HTTP 301/308 simples sem fragmento no destino preserva o `#fragment` nos navegadores modernos.

## 4. Rollback e Preservação de Branches

- **Branch `main`:** preserva a v2.2 original (`a809741`).
- **Branch `backup/v3-worker-d1`:** preserva localmente a arquitetura completa v3.0 com Cloudflare Workers + D1 e design refinado (`c54b92b`), sem credenciais.
- **Branch `v3-static`:** versão final 100% estática.
- **Rollback na Cloudflare Pages:** instantâneo via *Deployments -> Rollback* no painel, sem perda de dados ou migrações de banco.
