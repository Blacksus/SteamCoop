# Design

Referência navegável: `design/prototipo.html` (redimensione a janela para ver o layout de celular).
Canvas original (privado do autor): https://claude.ai/code/artifact/08b793eb-8512-48a7-94b6-dc6a43cc8e26

## Tokens

```scss
:root {
  // superfícies
  --bg: #0D1014;
  --header-bg: #11161B;
  --surface: #151A20;       // cards, filtro
  --surface-2: #1A2028;     // chips
  --border: #232B34;
  --border-strong: #2E3843; // inputs, tracejados

  // texto
  --text: #E8ECEF;
  --text-muted: #9AA6B2;
  --text-faint: #6F7B87;
  --text-on-segment: #C9D1D9;

  // destaque
  --accent: #F2A541;
  --accent-hover: #FFC27A;
  --on-accent: #1A1206;
  --error: #FF9B8A;

  // jogadores (avatares; texto #12161A por cima)
  --player-1: #F2A541;
  --player-2: #6CC4E0;
  --player-3: #D9A0F0;
  --player-4: #8FD694;
  --player-5: #F28B82;
  --player-6: #F7D774;
  --player-7: #9DB4FF;
  --player-8: #E6E6E6;

  --radius-sm: 6px;
  --radius: 8px;
  --radius-md: 10px;
  --radius-lg: 12px;
  --radius-xl: 16px;
}
```

## Tipografia (Google Fonts)

- **Space Grotesk** 500/700: logo, títulos, iniciais nas capas.
- **IBM Plex Sans** 400/500/600: interface e textos (base 15px).
- **IBM Plex Mono** 400/500: SteamIDs e campo de entrada.

| Uso | Desktop | Celular |
|---|---|---|
| Título da seção (h1) | 32px / 700 | 24px |
| Logo | 20px / 700 | 20px |
| Nome do jogo no card | 15px / 600 | 14px |
| Rótulos em caixa alta | 12px / 600, `letter-spacing: .06em` | igual |
| Campo de SteamID | 16px (evita zoom no iOS) | igual |

## Componentes

- **Header:** fundo `--header-bg`, borda inferior `--border`. Fixo no topo (sticky) só no desktop.
- **Formulário:** `label` visível; input 44px de altura, borda `--border-strong`, foco com contorno `--accent` de 2px; botão primário 44px, fundo `--accent`, texto `--on-accent`, ícone "+". No celular o botão vira só o ícone (texto mantido para leitores de tela).
- **Chip de jogador:** pílula `--surface-2`, avatar 32px, nome 14/600, linha secundária 12px muted, botão remover 40×40.
- **Segmented control:** contêiner `--surface` com borda; botões de 44px; ativo com fundo `--accent` e texto `--on-accent`; `aria-pressed`.
- **Card de jogo:** `--surface`, borda `--border`, raio 12px; capa 104px de altura (72px no celular); selo "Todos têm" em `--accent`; avatares de 22px.
- **Ícones:** SVG de traço (stroke 2), sem emoji.

## Responsivo

Breakpoint único: **640px**.

| | Desktop (> 640px) | Celular (≤ 640px) |
|---|---|---|
| Container | max-width 1200px, padding 24px | padding 16px |
| Header | logo e formulário na mesma linha; sticky | logo em cima, formulário 100%; não fixo |
| Chips | quebram linha; rótulo "Na sala:" | uma linha com rolagem horizontal; sem SteamID |
| Filtro | à direita do título | largura total; "Em comum" no lugar de "Somente em comum" |
| Grade | `repeat(auto-fill, minmax(220px, 1fr))`, gap 16px | 2 colunas, gap 10px |

## Acessibilidade

- Contraste mínimo 4.5:1 (os tokens acima já atendem sobre `--bg`).
- Alvos de toque ≥ 44px (o × do chip tem 40px; aumentar se possível).
- Só `<button>`, `<a>`, `<input>` + `<label>` reais. Foco visível em tudo.
- Erros com `role="alert"`; resumo e contagens com `aria-live="polite"`.
- Dono do jogo não só pela cor: avatar tem inicial/foto e `title` com o nome.
