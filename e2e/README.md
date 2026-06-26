# Testes

## Testes unitários (Vitest)

```bash
bun run test         # executa uma vez
bun run test:watch   # modo observação
```

Cobrem lógica pura sem rede:

- `src/lib/validations/processo.test.ts` — schemas de validação do cadastro de processos (etapas 1, 2 e completo).
- `src/lib/auth-utils.test.ts` — matriz de permissões por perfil e registro de auditoria (`logAction`) com o cliente Supabase mockado.

## Testes E2E (Playwright)

```bash
bun run test:e2e
```

Por padrão sobe o `vite dev` local. Para apontar para uma URL existente:

```bash
E2E_BASE_URL="https://sua-preview.lovable.app" bun run test:e2e
```

Os fluxos autenticados (processos, movimentações, auditoria) exigem credenciais
de um usuário semente. Sem elas, esses testes são automaticamente pulados e
apenas os fluxos públicos de login são executados:

```bash
E2E_EMAIL="usuario@municipio.gov" E2E_PASSWORD="senha" bun run test:e2e
```

> Na primeira execução pode ser necessário instalar os navegadores:
> `bunx playwright install chromium`

Specs:

- `e2e/auth.spec.ts` — tela de login, recuperação de senha e proteção de rotas.
- `e2e/processos.spec.ts` — listagem, busca e abertura do cadastro de processos.
- `e2e/movimentacoes.spec.ts` — listagem e busca de movimentações.
- `e2e/auditoria.spec.ts` — acesso à página de auditoria por perfis autorizados.
