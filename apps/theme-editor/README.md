# @zevaui/theme-editor

Pick a brand color, see the theme ZevaUI derives from it, adjust any color,
read what the contrast contract says about the result, and take it with you as JSON. Everything runs in the browser.

## Quick path

```bash
pnpm turbo run build --filter=@zevaui/theme-editor^...  # packages it imports
pnpm --filter @zevaui/theme-editor dev
```

## What it shows

- **Preview**: real `@zevaui/components`, themed by setting `--zui-*` variables
  on one element. Overlays (`Dialog`, `Menu`, `Select`) are not in it yet: they
  mount on `<body>`, outside that element.
- **Colors**: one field per token. An edit survives a change of brand color and
  belongs to the base theme it was made in.
- **Contract failures**: each failing pair with its ratio, updated as you type.
- **Warnings**: pairs the contract does not cover, such as button text on the
  accent.
- **Adjusted colors**: every token that had to move to clear a contrast floor.
- **Export**: copies or downloads `{theme, colors}`, the input of the MCP
  `validate_theme` tool. It is off while the theme fails the contract.
- **Import**: reads that same shape, or the output of the MCP `propose_theme`
  tool. A failing theme loads, so it can be fixed here. An unreadable color or an
  unknown base theme is refused; missing colors are derived and named.

## What it will never do

No server-side storage, no tenants, no accounts. Assigning themes to tenants
belongs to each consuming application (constitution, `RNF-08`). Exporting JSON is
as far as this app goes. See
`docs/adrs/0017-theme-editor-como-consumidor.md`, P3.
