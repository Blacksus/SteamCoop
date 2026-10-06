# Arquitetura, Steam API e variáveis de ambiente

## Por que existe `/api`

1. A Steam Web API e a API da loja **não enviam cabeçalhos CORS**, então o navegador bloqueia chamadas diretas.
2. Variáveis de ambiente usadas no build do Angular são embutidas no JavaScript publicado. A chave ficaria pública.

Por isso o Angular conversa só com funções serverless da Vercel (`/api/*`), que leem `process.env.STEAM_API_KEY` e repassam as chamadas. Não há servidor nem banco para manter.

```
Navegador (Angular)  ──>  /api/* (Vercel Functions, tem a chave)  ──>  Steam
```

## Variáveis de ambiente

| Variável | Onde é usada | Obrigatória |
|---|---|---|
| `STEAM_API_KEY` | só nas funções `/api` | sim |

- **Chave:** gere em https://steamcommunity.com/dev/apikey.
- **Desenvolvimento:** crie `.env` na raiz (copie de `.env.example`), ou defina `STEAM_API_KEY` como variável do sistema. O `vercel dev` lê ambos (ele **não** lê `.env.local`).
- **Publicado:** painel da Vercel › Project › Settings › Environment Variables (Production e Preview). Alternativa: `vercel env add STEAM_API_KEY`.
- Se precisar puxar as variáveis do projeto para a máquina: `vercel env pull .env`.

### Desenvolvimento local

Opção A (recomendada): `vercel dev`. Ele roda o dev server do Angular e as funções `/api` na mesma porta.

Opção B: `vercel dev --listen 3000` em um terminal (só para as funções) e `ng serve --proxy-config proxy.conf.json` em outro, com:

```json
{ "/api": { "target": "http://localhost:3000", "secure": false } }
```

## Rotas da aplicação (`/api`)

| Rota | Faz | Cache sugerido |
|---|---|---|
| `GET /api/resolve?input=` | aceita SteamID64, URL `/profiles/`, URL `/id/` ou vanity → `{ steamid }` | `s-maxage=86400` |
| `GET /api/player?steamid=` | `{ steamid, name, avatar, isPublic }` | `s-maxage=3600` |
| `GET /api/owned-games?steamid=` | `{ steamid, private: boolean, games: [{ appid, name }] }` | `s-maxage=600` |
| `GET /api/categories?appid=` | `{ appid, coop: boolean, vs: boolean }` (categorias 38 e 36), um appid por chamada (decisão do spike: não existe consulta em lote) | `s-maxage=604800, stale-while-revalidate=86400` |

- Validar entradas (steamid com 17 dígitos; appids numéricos; limitar tamanho do lote).
- Respostas de erro no formato `{ error: "code", message }` com status adequado (400, 404, 502).
- Nunca devolver nem logar a URL com `key=`.

## Endpoints da Steam

**Resolver vanity**

`GET https://api.steampowered.com/ISteamUser/ResolveVanityURL/v1/?key=KEY&vanityurl=NOME`
→ `response.success === 1` e `response.steamid`.

**Perfil**

`GET https://api.steampowered.com/ISteamUser/GetPlayerSummaries/v2/?key=KEY&steamids=ID`
→ `response.players[0]` com `personaname`, `avatarfull`, `communityvisibilitystate` (3 = público).

**Biblioteca**

`GET https://api.steampowered.com/IPlayerService/GetOwnedGames/v1/?key=KEY&steamid=ID&include_appinfo=1&include_played_free_games=1`
→ `response.games[]` com `appid`, `name`. Se a biblioteca for privada, `response` vem vazio (sem `games`): tratar como `private: true`.

**Capa do jogo** (sem chave, direto no `<img>`)

`https://cdn.akamai.steamstatic.com/steam/apps/<appid>/header.jpg`. Se falhar, usar o fallback em gradiente.

## Descobrir se um jogo é coop (categoria 38)

> **Decisão:** não há consulta em lote viável. Usamos o método 2 (um appid por chamada em `/api/categories`) com cache por jogo: `localStorage` no navegador + CDN da Vercel. Fila no frontend com concorrência baixa (3 a 4); 429 ou falha não são cacheados como "não coop" e voltam para a fila com espera crescente. Sem Redis por enquanto; reavaliar se o limite de taxa incomodar.

`GetOwnedGames` não traz categorias. Esta é a parte mais cara: uma biblioteca pode ter centenas de jogos.

1. **Primeira opção, em lote:** `IStoreBrowseService/GetItems/v1` aceita vários appids por chamada via `input_json` e pode devolver as categorias do jogo. Confirmar parâmetros e formato da resposta (referência não oficial: https://steamapi.xpaw.me/IStoreBrowseService). Se funcionar, use esta.
2. **Alternativa garantida, um por um:** `GET https://store.steampowered.com/api/appdetails?appids=<appid>&filters=categories&cc=br&l=portuguese`. Com `filters=categories` aceita só **um** appid por chamada e tem limite de taxa (ordem de ~200 chamadas a cada 5 minutos). Exige cache agressivo.

Seja qual for o método, use cache em camadas. Categoria de jogo é dado público e quase nunca muda:

1. **Navegador:** `localStorage` com `appid → isCoop` e data de verificação (validade de ~30 dias). Antes de chamar a API, filtrar o que já está em cache.
2. **CDN da Vercel:** `Cache-Control: s-maxage=604800, stale-while-revalidate=86400` em `/api/categories`. Ordenar os appids do lote para aumentar acertos de cache.
3. **Lotes no frontend:** dividir em lotes e mostrar os cards conforme chegam.
4. **Timeout:** respeitar o tempo máximo das funções da Vercel; se o lote não terminar, devolver em `checked` só o que foi verificado, e o frontend pede o resto.

Se o método 2 for o único viável e as bibliotecas forem grandes, avaliar um cache compartilhado (Upstash Redis/Vercel KV). Isso continua sem servidor próprio, mas confirme com o autor antes de adicionar.
