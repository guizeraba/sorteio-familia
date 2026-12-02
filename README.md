# Amigo Secreto Festivo (v3.0)

Aplicativo web gratuito para organizar sorteios de Amigo Secreto à distância, sem cadastro, com links individuais protegidos, compartilhamento pelo WhatsApp, recuperação de lista pelo organizador e revelação interativa na caixa de presente.

Desenvolvido por [GA Tutoriais](https://www.youtube.com/@gatutoriais2).

## Arquitetura

- **Frontend:** React 19, TypeScript (`strict`), Vite e Tailwind CSS compilado em build-time.
- **Backend & Hospedagem:** Cloudflare Workers + Static Assets + Cloudflare D1 (SQLite serverless) + Rate Limiting Binding nativo + Cron Trigger diário de expiração.
- **Privacidade:** links com tokens opacos de 192 bits em fragmento `#`, hashes SHA-256 indexados no D1, nomes cifrados em repouso (AES-256-GCM com nonces únicos e AAD), expiração automática (15, 30 ou 60 dias) e exclusão manual imediata.

## Execução Local

### Pré-requisitos
- Node.js 20+ e npm

### Passo a passo
1. Instale as dependências respeitando o lockfile:
   ```bash
   npm ci
   ```
2. Crie o arquivo `.dev.vars` a partir do modelo (ignorado pelo Git):
   ```bash
   copy .dev.vars.example .dev.vars
   ```
3. Aplique a migration inicial no banco D1 local:
   ```bash
   npm run db:migrate:local
   ```
4. Gere o build do frontend e inicie o Worker com Static Assets + D1 local:
   ```bash
   npm run build
   npm run dev:worker
   ```
   A aplicação completa estará disponível em `http://127.0.0.1:8787/`.

## Scripts Úteis

- `npm run typecheck` — verificação estrita de tipos (frontend + worker).
- `npm test` — testes unitários e de integração com D1 local (Miniflare).
- `npm run build` — gera o bundle de produção em `dist/`.
- `npm run dev:worker` — executa Worker + Static Assets + D1 localmente via Wrangler.

## Migração e Rollback

Consulte [docs/MIGRACAO_E_ROLLBACK.md](docs/MIGRACAO_E_ROLLBACK.md) para o procedimento de transição a partir da v2.2 na Vercel e rollback seguro preservando sorteios v3.0.
