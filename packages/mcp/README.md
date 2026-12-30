# @zevaui/mcp

An MCP server that exposes Zevaui's resolved theme tokens, its component
metadata, its contrast validator and a theme generator to agents, over stdio.

## Quick path

1. Install `@zevaui/mcp` (it ships a `zevaui-mcp` bin, not a library import).
2. Point your MCP host at the bin over stdio. For example, in a Claude
   Desktop-style config:

   ```json
   {
     "mcpServers": {
       "zevaui": {
         "command": "npx",
         "args": ["-y", "@zevaui/mcp"]
       }
     }
   }
   ```

   The bin (`./dist/bin.js`) speaks JSON-RPC over stdio and answers
   `initialize` with `protocolVersion: "2025-06-18"` and
   `serverInfo.name: "@zevaui/mcp"`. It writes nothing to stderr on a clean
   run.
3. From the connected client, read a theme via `resources/read` or call
   `validate_theme`, `propose_theme`, `list_components` or `get_component`.

## Resources: the three resolved themes

| URI | Content |
|---|---|
| `zevaui://tokens/light` | Flat JSON object with one `token-name: value` pair per semantic token, the light theme fully resolved. |
| `zevaui://tokens/dark` | Same shape, dark theme. |
| `zevaui://tokens/high-contrast` | Same shape, high-contrast theme. |

Each resource's `mimeType` is `application/json`. There is no nesting and no
references left to resolve — what you read is what a component would render.

## Tool: `validate_theme`

Validates a set of theme tokens against the design system's contrast
contract. It runs in one of two modes depending on whether `colors` is
supplied.

```ts
{
  theme: "light" | "dark" | "high-contrast", // closed enum
  colors?: Record<string, string>            // optional
}
```

- **Omit `colors`** to self-check the shipped palette for `theme` — this is
  the "is our own theme still passing?" mode.
- **Pass `colors`** to pre-flight a candidate palette (e.g. one an agent is
  about to propose) against `theme`'s threshold, before it ever ships.

The result shape is the same either way:

```ts
{
  pass: boolean,
  violations: Array<{
    rule: "missing-token" | "invalid-color" | "low-contrast",
    tokens: string[],
    expected: string,
    actual: string,
    message: string,
  }>
}
```

`theme` selects the minimum contrast ratio the check enforces: **4.5:1 for
`light` and `dark`, 7.0:1 for `high-contrast`.** Because `theme` is a closed
enum in the tool's input schema, an unknown theme id is rejected at the
protocol level (a schema validation error) — it never silently falls back to
a default threshold.

## Tool: `propose_theme`

Derives every color token of a theme from one brand color, and validates the
result before returning it.

```ts
{
  theme: "light" | "dark" | "high-contrast", // closed enum
  brandColor: string,                        // hex or oklch(L C H)
  strict?: boolean                           // error instead of warnings
}
```

It returns:

```ts
{
  theme: { id: string, colors: Record<string, string> },
  validation: { pass: boolean, violations: [...] }, // as in validate_theme
  adjustments: Array<{ token: string, from: string, to: string, reason: string }>,
  warnings: string[],
}
```

The brand color reaches the accent exactly as given. `adjustments` lists the
tokens that had to move to clear a contrast floor.

**Read `warnings` even when `validation.pass` is `true`.** They report pairs the
contract does not cover, such as button text on the accent: a pure yellow brand
passes validation and still makes an unreadable button. With `strict: true` the
call returns an error instead. A color it cannot read is always an error.

The algorithm is `proposeTheme()` in `@zevaui/constraints`.

## Tools: `list_components` and `get_component`

Both read the manifest `@zevaui/components` generates at build time, from the
version installed next to this server.

- **`list_components`** takes no input and returns `{ components: [...] }`. Each
  entry has `name`, `import`, `clientOnly`, `slots` and `variants` (axis names
  only), plus `deprecated` when it applies.
- **`get_component`** takes `{ name }` and returns that component's full entry:

```ts
{
  name: string,
  className: string,
  clientOnly: boolean,
  import: string,
  slots: string[],
  variants: Array<{ axis: string, values: string[], default?: string }>,
  classNames: string[],
  tokens: string[],
  deprecated?: { since: string, removeIn?: string, replacement?: string, note?: string },
}
```

`deprecated.removeIn` is the day the component may be removed, as `YYYY-MM-DD`.

`name` is a closed enum, so an unknown component is rejected with the list of
valid names. The manifest describes styling metadata, **not the full React
props**: for those, read the types `@zevaui/components` ships.

`@zevaui/components` is a dependency of this package, so installing the server
also installs it and its React peers. No React code is loaded at runtime.

## Scope: 3 of the 6 tools named in ADR-0001 D8

`validate_theme`, `list_components` and `get_component` are implemented.
`propose_theme` is an addition ADR-0001 did not name (see ADR-0020).
`search_tokens`, `get_token` and `list_themes` are not, because the three static
resources above already cover them (a resource list already answers "what
themes/tokens exist"). See
`docs/adrs/0003-servidor-mcp-de-tokens-y-validacion.md`.

## Non-text contrast (WCAG 1.4.11) is enforced

This server reuses `@zevaui/constraints`, which enforces WCAG 1.4.11
(Non-text Contrast) since ADR-0010: declared non-text pairs (borders, and
tone-default against their own tone-subtle fill) are checked against a flat
3.0:1 floor across every theme, alongside the text pairs. A `validate_theme`
pass still only covers pairs declared in the contract — contrast that is not
declared as a pair (e.g. focus rings) remains outside its coverage; see
`@zevaui/constraints`'s README for the full pair list.

## Checklist

- [ ] Your MCP host launches `zevaui-mcp` over stdio, not HTTP.
- [ ] You understand `validate_theme`'s `theme` selects the threshold, and
      is rejected outright if it isn't `light`, `dark`, or `high-contrast`.
- [ ] You are not treating `get_component` as a full props reference; it
      describes variants, slots, classes and tokens.
- [ ] You read `propose_theme`'s `warnings`, not only `validation.pass`.
- [ ] You are not treating a `validate_theme` pass as covering contrast pairs
      the contract does not declare (e.g. focus rings).

## Next step

See `docs/adrs/0003-servidor-mcp-de-tokens-y-validacion.md` for the reasoning
behind what shipped and what was deliberately deferred.
