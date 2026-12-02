# Amigo Secreto Festivo (v3.0 Estática)

Aplicativo web gratuito e **100% estático** (executado exclusivamente no navegador) para organizar sorteios de Amigo Secreto à distância, sem cadastro, sem banco de dados e sem envio de nomes ou resultados ao servidor.

Mantido por [GA Tutoriais](https://www.youtube.com/@gatutoriais2) • Contato: `acessoriagatutoriais@gmail.com`.

## Características Principais

- **100% no navegador:** sorteio em ciclo único com `crypto.getRandomValues` (*rejection sampling* + Fisher-Yates) e lista exibida na ordem original digitada (independente do resultado).
- **Zero servidor de dados:** nenhum nome, apelido ou resultado é transmitido ao servidor, analytics ou serviços de publicidade.
- **WhatsApp e controle manual:** envio individual com mensagem pronta, cópia com fallback e marcação exclusivamente manual de *Enviado*.
- **Backup local opcional:** salvamento automático no `localStorage` do dispositivo + exportação/restauração opcional em arquivo `.json` local.
- **Compatibilidade legada:** links antigos `#/?secret=...` continuam abrindo com validação estrita.
- **Sugestões de presentes:** seção pública exibida após a revelação (`Até R$ 30`, `Até R$ 50`, `Até R$ 100` e `Presentes criativos`), com configuração centralizada em [src/config/affiliates.ts](src/config/affiliates.ts) (ofertas comerciais desativadas por padrão).

## Execução Local

```bash
npm ci
npm run build
npm run preview
```

Acesse `http://127.0.0.1:4173/`.

## Scripts

- `npm run dev`: servidor de desenvolvimento Vite.
- `npm run build`: build estático de produção em `dist/`.
- `npm run preview`: pré-visualização local do build `dist/`.
- `npm run typecheck`: verificação estrita TypeScript.
- `npm test`: testes automatizados (Vitest).

## Hospedagem Gratuita na Cloudflare Pages

Consulte [docs/MIGRACAO_E_ROLLBACK.md](docs/MIGRACAO_E_ROLLBACK.md) para publicação estática gratuita na Cloudflare Pages, ativação opcional de métricas de visita sem cookies (Cloudflare Web Analytics) e transição dos links antigos.
