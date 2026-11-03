# A² Sales Intelligence CRM

CRM de inteligência de vendas (Aguiar Advisory) — React + Vite + TypeScript + Tailwind + shadcn/ui, backend Skip Cloud (PocketBase).

## Estrutura

- `src/` — aplicação frontend (páginas, componentes, hooks, serviços)
- `pocketbase/migrations/` — migrações JS do banco (coleções, campos, seed inicial)
- `pocketbase/hooks/` — lógica server-side (validação de duplicidade, score, ranking semanal, logs de estágio, defaults de usuário)

## Requisitos

- Node.js + pnpm (ou bun)
- Backend Skip Cloud conectado ao projeto (client em `src/lib/pocketbase/client.ts`)

## Desenvolvimento

```bash
pnpm install
pnpm dev
```

## Backend

As alterações de banco são feitas SOMENTE por migrações em `pocketbase/migrations/` (nunca mutar coleções pelo app). Lógica server-side fica em `pocketbase/hooks/`, com secrets lidos via `$os.getenv` (nunca em arquivos `.env`).

## Observação sobre dados

A base comercial inicial (`Base_Leads_A²_Inicial.xlsx`) **não faz parte do repositório** — não foi anexada ao projeto. Quando anexada, pode ser importada pela tela de prospecção semanal ou via seed de migração; não versionar dados de clientes no Git.
