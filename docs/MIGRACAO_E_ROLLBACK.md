# Estratégia de Migração (v2.2 -> v3.0) e Procedimento de Rollback

## 1. Preservação da Versão 2.2 e da Branch `main`

- A branch `main` (commit `a809741`, v2.2) e o site publicado em `https://meu-amigo-secreto-facil.vercel.app/` permanecem intactos durante todo o desenvolvimento e validação na branch `feat/v3-cloudflare-security`.
- Antes de qualquer merge futuro para `main`, recomenda-se criar a tag `v2.2-stable` em `a809741`.

---

## 2. Transição do Endereço Antigo (Vercel) para Cloudflare (`workers.dev`)

### Fase A — Publicação Paralela (Zero Downtime)
1. Provisionar o banco D1 (`amigo-secreto-db`) na Cloudflare, atualizar `database_id` no `wrangler.jsonc` e aplicar `migrations/0001_init.sql` em produção.
2. Configurar o segredo `APP_SECRET` (mínimo 32 bytes aleatórios de alta entropia) via `npx wrangler secret put APP_SECRET`.
3. Publicar a v3.0 no endereço gratuito `https://<projeto>.workers.dev` e validar criação, pré-visualização, abertura da caixa, recuperação, exclusão, headers HTTP e preview no WhatsApp.
4. Manter `https://meu-amigo-secreto-facil.vercel.app/` acessível durante a janela de transição para não interromper sorteios v2.2 eventualmente em andamento.

### Fase B — Preservação dos Links Antigos (`#/?secret=...`)
- Links antigos gerados na v1/v2 têm o formato `https://meu-amigo-secreto-facil.vercel.app/#/?secret=<base64>`.
- Como o parâmetro fica no fragmento `#` (que **não** é enviado em requisições HTTP ao servidor), qualquer redirecionamento do domínio antigo para o novo endereço deve ser **HTTP 301/308 simples** (os navegadores modernos preservam o `#fragment` automaticamente em redirecionamentos 301/308 quando o `Location` de destino não define outro fragmento) **ou** um banner discreto na v2.2 direcionando novos sorteios para a v3.0.
- Na v3.0, o roteador em `src/App.tsx` + `src/utils/legacySecret.ts` continua abrindo links `#/?secret=<base64>` válidos com validação estrita e aviso claro de compatibilidade (sem atribuir a eles as garantias de segurança da v3.0).

---

## 3. Procedimento de Rollback Preservando Sorteios v3.0

Qualquer rollback de código após a publicação da v3.0 **nunca deve apagar ou recriar o banco D1 nem reverter migrations de forma destrutiva**, garantindo que todos os sorteios v3.0 ativos e seus links `#/r/<token>` e `#/o/<token>` continuem válidos.

### Regra de Ouro para Migrations D1
- Todas as migrations em `migrations/` devem ser **estritamente aditivas** (ex.: novas colunas opcionais com `DEFAULT`, novos índices, novas tabelas).
- Nunca executar `DROP TABLE`, `DROP COLUMN` ou rotação não planejada de `APP_SECRET` durante um deploy com sorteios ativos.

### Passo a Passo de Rollback
1. **Rollback imediato do Worker/Frontend (segundos, preservando 100% dos sorteios v3.0):**
   ```bash
   npx wrangler deployments list
   npx wrangler rollback
   ```
   O `wrangler rollback` retorna instantaneamente o Worker e os Static Assets para a revisão anterior mantendo o mesmo banco D1 e o mesmo `APP_SECRET`, preservando integralmente todos os sorteios v3.0 já emitidos.
2. **Rollback no Git:**
   - Criar commit de reversão (`git revert <sha>`) em vez de reescrever histórico da `main`.
3. **Recuperação pontual do banco D1 (somente em caso de corrupção acidental):**
   - Utilizar **Cloudflare D1 Time Travel** (`wrangler d1 time-travel info/restore`, retenção de até 7 dias no plano Free) para restaurar o estado exato anterior ao incidente.
4. **Contingência extrema (indisponibilidade da v3.0 antes da desativação da Vercel):**
   - Enquanto a v2.2 permanecer ativa na Vercel, novos sorteios podem ser temporariamente direcionados para a v2.2 sem afetar o banco D1 da v3.0, que permanecerá intacto até a normalização.
