# Especificação funcional

## Objetivo

O usuário digita SteamIDs no header. Para cada jogador adicionado, o app busca a biblioteca e mostra só os jogos com **Co-op online** (categoria 38 da loja Steam, a mesma do filtro `category2=38`). Com dois ou mais jogadores, é possível ver apenas os jogos que **todos** possuem.

## Entrada de jogador (header)

- Campo único que aceita:
  - SteamID64 (17 dígitos, começa com `7656119`);
  - URL `https://steamcommunity.com/profiles/<steamid64>`;
  - URL `https://steamcommunity.com/id/<vanity>` ou só o `<vanity>`.
- Envio por Enter ou pelo botão Adicionar.
- Validações e mensagens (abaixo do campo, `role="alert"`):
  - vazio → "Digite um SteamID64 (17 dígitos) ou a URL do perfil."
  - não encontrado → "Não encontramos esse perfil na Steam."
  - já adicionado → "Esse jogador já está na sala."
  - perfil privado ou biblioteca oculta → o jogador entra na sala, mas com aviso no chip ("Biblioteca privada") e **não conta** para a comparação.
  - falha de rede/Steam → "A Steam não respondeu. Tente de novo."
- Limite sugerido: 8 jogadores.
- Ao adicionar com sucesso, o campo é limpo.

## Jogadores na sala (chips)

- Cada chip: avatar (foto da Steam; fallback com inicial e cor do jogador), nome, SteamID (só desktop) e quantidade de jogos coop e PvP ("N coop · M PvP"; um jogo com as duas categorias conta nas duas).
- Botão remover (×) com `aria-label="Remover <nome>"`.
- Enquanto carrega a biblioteca: chip com indicador de carregamento.
- Cada jogador recebe uma cor fixa de uma paleta (ver DESIGN.md), usada no avatar e nos marcadores dos cards.
- Persistir a sala na URL (`?ids=7656...,7656...`) para poder compartilhar o link. Opcional: lembrar no `localStorage`.

## Lista de jogos

- Filtro de modo **Tanto faz (N) / Coop (N) / PvP (N)**, padrão **Tanto faz** (coop ou PvP): aparece com 1+ jogador válido. As contagens seguem o filtro "em comum" quando ele está ligado.
- Título conforme o modo: "Jogos coop online", "Jogos PvP online" ou "Jogos multiplayer online", + frase de resumo:
  - 1 jogador: "N jogos com <Co-op online | PvP online | Co-op ou PvP online> na biblioteca de <nome>."
  - 2+: "N jogos no total · M em comum entre os K jogadores."
  - filtro "em comum" ligado: "Mostrando M jogos que todos os K jogadores têm."
- Lista = **união** dos jogos do modo escolhido entre os jogadores válidos.
- Filtro segmentado **Todos (N) / Somente em comum (M)**: só aparece com 2+ jogadores válidos. Com 1 jogador, mostrar "Adicione outro SteamID no topo para comparar."
- Ordenação: quem tem mais donos primeiro; empate por nome (A–Z, `localeCompare` pt-BR).
- Card do jogo:
  - capa (`header.jpg` da Steam; fallback em gradiente com as iniciais do jogo);
  - selo "Todos têm" quando todos os jogadores válidos possuem (só com 2+);
  - nome;
  - etiquetas "Coop" e/ou "PvP" conforme as categorias do jogo;
  - avatares pequenos de quem possui + texto "X de K" (ou "na biblioteca" com 1 jogador);
  - clicar abre a página do jogo na loja (`https://store.steampowered.com/app/<appid>`) em nova aba.
- Estado vazio sem jogadores: bloco "Comece pelo seu SteamID" (ver protótipo).
- Estado vazio com filtro "em comum" sem resultados: "Nenhum jogo com <categoria do modo> em comum entre todos os jogadores."
- Carregamento: esqueleto de cards enquanto as categorias são verificadas; os cards podem ir aparecendo conforme os lotes chegam.

## Regras de comparação

- `multiplayerGames(player)` = jogos da biblioteca cujo appid tem categoria 38 (Co-op online) **ou** 36 (PvP online).
- Cada jogo traz as duas marcações, `coop` e `vs`; um mesmo jogo pode ter as duas. Assim, os jogos em comum de cada modo saem da mesma lista filtrando por `coop` ou por `vs`.
- `union` = união de `multiplayerGames` dos jogadores válidos.
- `common` = interseção (jogo presente em todos os jogadores válidos).
- Jogadores privados ou com erro ficam fora de `union` e `common`, e o total K conta apenas os válidos.
- Tudo derivado com `computed()` a partir da lista de jogadores e do filtro.

## Fora do escopo (por enquanto)

Login com Steam, lista de amigos, filtros por gênero, número máximo de jogadores do jogo, tempo de jogo.
