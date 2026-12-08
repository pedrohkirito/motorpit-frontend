# MotorPit — Frontend

Interface web do **MotorPit**, sistema de gestão para oficinas mecânicas pequenas. Usado principalmente pela
recepção, no computador de mesa. Todo o texto da interface é em português do Brasil.

- **Stack:** Next.js (App Router) com **export estático**, TypeScript strict, Tailwind CSS + shadcn/ui (Radix),
  TanStack Query, React Hook Form + Zod, Vitest + Testing Library + MSW, Playwright.
- **API:** `https://api.motorpit.finzup.com.br` (configurável por `NEXT_PUBLIC_API_URL`), sessão por cookie
  httpOnly (`credentials: 'include'` + header `X-MotorPit-Client: web`).
- **Hospedagem:** S3 privado + CloudFront (deploy por GitHub Actions com OIDC). Detalhes no plano técnico.

## Rodando localmente

Requisitos: Node 22+ e npm.

```bash
npm ci
cp .env.example .env.local   # ajuste NEXT_PUBLIC_API_URL se tiver a API rodando

npm run dev:mock   # sem backend: API simulada (MSW) no navegador, dados de exemplo
npm run dev        # contra a API real em NEXT_PUBLIC_API_URL
```

No modo simulado os dados ficam no `localStorage` do navegador (limpe-o para voltar ao estado inicial).
Usuários de exemplo: veja `src/mocks/seed.ts`.

## Scripts

| Script                               | O que faz                                                                                               |
| ------------------------------------ | ------------------------------------------------------------------------------------------------------- |
| `npm run lint`                       | ESLint + Prettier (check)                                                                               |
| `npm run typecheck`                  | `tsc --noEmit`                                                                                          |
| `npm test` / `npm run test:coverage` | Vitest (unitários e componentes; cobertura mínima de 70% em `lib/`, `features/` e `components/domain/`) |
| `npm run build`                      | Export estático em `out/`                                                                               |
| `npm run build:mock`                 | Export estático com a API simulada ligada (usado pelo e2e)                                              |
| `npm run e2e`                        | `build:mock` + Playwright                                                                               |
| `npm run api:generate`               | Gera `src/lib/api/schema.d.ts` a partir do OpenAPI do backend (`OPENAPI_SOURCE`)                        |

## Estrutura

```
src/
  app/                 rotas (export estático; telas de detalhe usam ?id=)
  components/ui/       shadcn/ui
  components/domain/   componentes do domínio (AppShell, DataTable, StatusBadge, MoneyInput...)
  features/<modulo>/   chamadas à API, hooks do TanStack Query, formulários e regras de tela
  lib/                 cliente HTTP, auth, dinheiro (centavos), formatação, validações, permissões
  mocks/               API simulada (MSW): seed, banco em memória e handlers por módulo
tests/
  unit/                Vitest + Testing Library + MSW
  e2e/                 Playwright contra a API simulada
```

## Convenções

- Dinheiro sempre em **centavos inteiros**; conversão só em `src/lib/money.ts`.
- Datas exibidas em `America/Sao_Paulo` (`src/lib/format.ts`).
- Cada oficina cliente é uma **company**; o front nunca envia `companyId` (vem da sessão na API).
- Ações com efeito financeiro, de estoque ou fiscal enviam `Idempotency-Key`.
- O menu esconde o que o perfil não pode ver, mas a regra de verdade é a da API.
- Sem `.only`/`.skip` nos testes (o lint bloqueia).

## CI/CD

- `ci.yml` (todo PR e push): `npm ci` → lint → typecheck → Vitest com cobertura → `next build` → build com mock →
  Playwright. Não usa nenhum segredo.
- `deploy.yml`: build com `NEXT_PUBLIC_API_URL` → OIDC (`AWS_FRONTEND_ROLE_ARN`) → `aws s3 sync` (assets
  `_next/static` com cache imutável de 1 ano, HTML com `no-cache`) → invalidação do CloudFront.
  **Desligado até a conta AWS existir:** só roda no push da `main` se a variável de repositório
  `AWS_ENABLED` for `true`, ou manualmente em _Actions → Deploy → Run workflow_.

### Ligando o deploy (quando a AWS existir)

1. Rodar a infra do backend (_Motorpit Infra_), que cria o bucket do front, o CloudFront (com a CloudFront
   Function que reescreve `/rota` → `/rota/index.html`) e o papel OIDC do front.
2. Neste repositório, criar o environment `production` (regra de branch: só `main`) com:
   - secret `AWS_FRONTEND_ROLE_ARN`;
   - variables `AWS_REGION=us-east-2`, `FRONTEND_BUCKET`, `CLOUDFRONT_DISTRIBUTION_ID`,
     `NEXT_PUBLIC_API_URL=https://api.motorpit.finzup.com.br` (ou a URL `*.cloudfront.net` da API antes do DNS).
3. Rodar _Actions → Deploy → Run workflow_ uma vez para conferir.
4. Criar a variável de repositório `AWS_ENABLED=true` para deploy automático a cada push na `main`.
5. Proteger a `main` exigindo o CI verde.
