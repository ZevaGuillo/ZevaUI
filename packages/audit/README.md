# @zevaui/audit

Reports which ZevaUI components and design tokens an app actually uses, and at which design-system
version, so "who uses what" is a CI artifact instead of a guess.

Private and unpublished. Consumers do not install it — they call the reusable
workflow, which runs this scanner straight from a checkout.

## Quick path (for a consumer repository)

```yaml
# .github/workflows/ds-usage.yml
name: DS usage

on:
  pull_request:

jobs:
  audit:
    uses: ZevaGuillo/ZevaUI/.github/workflows/audit-ds-usage.yml@v1
```

That produces a `ds-usage-report-*` artifact and a table in the run's step
summary. No install step, no token, no network call, no inputs to decide.

### Inputs

| Input | Required | Default | What it does |
|---|---|---|---|
| `app` | no | the caller's `github.repository` | The identity the report is labelled with. |
| `working-directory` | no | `.` | Subdirectory of your checkout to scan. |
| `ds-ref` | no | `main` | The design-system revision whose scanner runs. |
| `enforce-deprecations` | no | `false` | Fail the job when you use a component whose removal date has passed. |

### When to pin `ds-ref`

The report records which DS version **you** use. It does not record which
scanner produced it. On the default the scanner moves with `main`, so pin a tag
whenever a report has to be comparable over time:

```yaml
    with:
      ds-ref: v1
```

Without a pin, a change to the scanner's ceiling — the day barrel re-exports
start being detected, say — grows your `components[]` without you touching a
line, and nothing in the report distinguishes that from you adopting new
components. The trade is recorded in ADR-0009 D3.

### Deprecated components

The job warns about each deprecated component your app uses, with its removal
date and its replacement. It does not fail because of them unless you ask:

```yaml
    uses: ZevaGuillo/ZevaUI/.github/workflows/audit-ds-usage.yml@<full commit SHA>
    with:
      enforce-deprecations: true
      ds-ref: <the same SHA>
```

Use a commit here, not `@v1`: that tag does not have this input yet, and GitHub
rejects a workflow call with an input it does not know.

It then fails from the removal date on, even if you changed nothing that day.

Pin `ds-ref` to a commit when you turn this on. On `main`, a deprecation we
publish reaches your CI without a change of yours. A pin also freezes the list,
so you only hear about new deprecations when you move it.

A green run does not prove your app is clean: the scanner misses some imports,
listed under [What it detects, and what it does not](#what-it-detects-and-what-it-does-not).

### Monorepo consumers

Call it once per app, and name each one. The default is refused — not silently
applied — whenever `working-directory` points somewhere other than `.`, because
labelling one app's report with the whole repository's name is the mistake this
tool exists to prevent:

```yaml
jobs:
  audit-web:
    uses: ZevaGuillo/ZevaUI/.github/workflows/audit-ds-usage.yml@v1
    with:
      app: web
      working-directory: apps/web
      ds-ref: v1
  audit-admin:
    uses: ZevaGuillo/ZevaUI/.github/workflows/audit-ds-usage.yml@v1
    with:
      app: admin
      working-directory: apps/admin
      ds-ref: v1
```

## The report

```json
{
  "app": "web",
  "dsVersion": "1.2.3",
  "dsVersionSource": "installed",
  "components": ["Alert", "Button", "Card"],
  "generatedAt": "2026-01-01T00:00:00.000Z",
  "tokens": ["--zui-color-text-primary", "--zui-radius-card"]
}
```

`dsVersionSource` is not decoration. `dsVersion` resolves in a cascade —
the exact installed version from `node_modules` first, the declared range from
your `package.json` second — and without the source, an exact `"1.2.3"` and a
merely-declared `"^1.2.0"` would be indistinguishable. When neither exists the
run fails rather than reporting a guessed version, because a false audit signal
is worse than a missing one.

`tokens` lists every design token referenced through `var(--zui-*)`, whether or
not it exists. Names longer than 64 characters after `--zui-` are ignored. An empty list means none were found. The key is absent when there
are more than 500, the most the registry accepts.

### Unknown tokens

The step summary has an `unknown tokens` row: names your code references that
the installed version does not have, because of a rename, a removal or a typo.

**It needs your dependencies installed.** The check reads the token manifest from
`node_modules`, and the reusable workflow installs nothing, so there the row says
`not checked`. Run the scanner by hand after an install to get it (see
[Local development](#local-development)).

## What it detects, and what it does not

Detected: single-line named imports, multi-line named imports, aliased imports
(reported under the real exported name), side-effect imports, and all of the
above written without terminating semicolons.

**Not** detected, and asserted absent in the fixture rather than left to work
by accident:

- namespace imports (`import * as Zui from "@zevaui/components"`)
- dynamic `import()`
- type-only imports (`import type { ButtonProps } from ...`)
- barrel re-exports (`export { Button } from "@zevaui/components"`)
- any subpath beyond the three declared exports — `./styles.css` and
  `./components.manifest.json` carry zero components and must never phantom

Tokens are found in `.css` files and in JS/TS strings and template literals.
**Not** detected: `.scss`, names built at run time (`` `var(--zui-${name})` ``),
Tailwind 4's `bg-(--zui-*)`, and names passed to `getPropertyValue`.

If your app reaches components through a re-export barrel, this report will
undercount you. That gap is real, named here and in ADR-0009, and not papered
over.

## Skipped files

The step summary carries a `skipped files` count. It names everything the walk
could **not** read: symlinks (never followed), unreadable directories,
non-file entries, files over 1 MB, and files that threw on read.

It deliberately does not count pruned directories (`node_modules`, `dist`,
`.git`, …) or files outside the extension allowlist. Those are documented,
stable exclusions; counting them would drown the one signal the number carries.

A non-zero count means part of your tree was not audited. Treat it as such.

## Deprecating a component (maintainers)

1. Set `deprecated` on its entry in `packages/components/src/registry.ts`.
2. Add the same component to `packages/audit/deprecations.json`:

   ```json
   {
     "component": "OldMenu",
     "since": "1.4.0",
     "announced": "2027-01-01",
     "removeIn": "2027-06-30",
     "replacement": "Menu"
   }
   ```

`since`, `removeIn` and `replacement` must match the registry. `removeIn` needs
at least 90 days after `announced`, the day the deprecation is published. CI
checks both with `node scripts/assert-deprecations-in-sync.js`, which needs a
build first.

Keep the entry after removing the component: consumers that never upgraded still
use it.

## Local development

```bash
pnpm --filter @zevaui/audit test        # unit tests
pnpm --filter @zevaui/audit run audit:gate   # proof-of-teeth gate
```

`audit:gate` runs the real scanner against `__fixtures__/consumer`, a fixture
app with a committed known-correct answer, and fails unless the produced report
deep-equals `__fixtures__/expected-report.json`. It also plants a decoy import
inside the fixture's `node_modules` at run time to prove that directory is
really pruned, and removes it afterwards.

It is a raw script rather than a turbo task on purpose: it mutates the fixture
tree while running, and that side effect must never be memoised by a cache.

To run the scanner by hand against any directory:

```bash
AUDIT_APP=web GITHUB_WORKSPACE=/path/to/app node packages/audit/scripts/audit-usage.js
```

The report is the only thing on stdout — diagnostics go to stderr — so it pipes
into `jq` cleanly.
