# Coop Lobby — instruções para o Claude Code

App web para comparar os jogos **Co-op online** (categoria Steam 38) que vários usuários possuem na Steam e listar os que eles têm em comum.

Leia antes de codar:

- `docs/SPEC.md`: comportamento, estados e regras de negócio.
- `docs/DESIGN.md`: tokens visuais, componentes e layout responsivo.
- `docs/STEAM_API.md`: arquitetura, endpoints da Steam e variáveis de ambiente.
- `design/prototipo.html`: protótipo navegável (abra no navegador). É a **referência visual e de comportamento**. Não copie o código dele, reimplemente em Angular.

## Stack

- **Frontend:** Angular (versão estável mais recente), standalone components, signals para estado, control flow novo (`@if`, `@for`), `HttpClient` com `provideHttpClient(withFetch())`. Sem NgModules.
- **Estilo:** SCSS com CSS custom properties (tokens de `docs/DESIGN.md`). Sem biblioteca de componentes.
- **"Backend":** apenas funções serverless da Vercel em `/api` (TypeScript, runtime Node). Elas existem só para guardar a chave da Steam e contornar o CORS. Não criar servidor, banco ou autenticação.
- **Hospedagem:** Vercel (frontend estático + `/api`).
- **Testes:** os que o Angular CLI gerar por padrão; cobrir a lógica de comparação (união/interseção) com testes unitários.

## Regras inegociáveis

1. **A chave `STEAM_API_KEY` nunca vai para o código Angular.** Nada de `environment.ts` com a chave, nada de `define`/`fileReplacements` com ela. Só `process.env.STEAM_API_KEY` dentro de `/api`.
2. O Angular só chama rotas relativas `/api/...`. Nunca `api.steampowered.com` ou `store.steampowered.com` diretamente.
3. `.env`, `.env.local` e similares ficam no `.gitignore`. O repositório tem só `.env.example`.
4. Não logar a chave nem URLs que a contenham.

## Estrutura sugerida

```
/api
  _lib/steam.ts          # fetch da Steam, leitura da chave, erros
  resolve.ts             # SteamID64 / URL / vanity -> steamid
  player.ts              # resumo do perfil (nome, avatar, visibilidade)
  owned-games.ts         # jogos da biblioteca
  coop-filter.ts         # quais appids têm categoria 38 (cacheável)
/src/app
  core/steam-api.service.ts
  core/coop-cache.ts     # cache local appid -> isCoop
  state/lobby.store.ts   # signals: jogadores, filtro, derivados
  features/header/       # logo + formulário de SteamID + chips
  features/games/        # título, resumo, filtro, grade de cards
  shared/                # avatar, card de jogo, segmented control
```

## Comandos

- Desenvolvimento: `vercel dev` (sobe o Angular e as funções `/api` juntos, lendo `.env`; ele não lê `.env.local`). Ver `docs/STEAM_API.md` para alternativa com `ng serve` + proxy.
- Build: `ng build` (a Vercel detecta Angular automaticamente).

## Ordem de trabalho

1. **Spike da API** (ver `docs/STEAM_API.md`, seção "Descobrir se um jogo é coop"): confirmar qual método de categoria funciona em lote antes de construir a UI.
2. Scaffold Angular + funções `/api` + `vercel dev` rodando.
3. Store de estado e lógica de comparação, com testes.
4. UI desktop seguindo o protótipo, depois os ajustes de celular (breakpoint 640 px).
5. Estados de carregamento, perfil privado e erros.
6. Deploy na Vercel com `STEAM_API_KEY` configurada no painel.

Código e comentários em inglês; textos da interface em português do Brasil.
