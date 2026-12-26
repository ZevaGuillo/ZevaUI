---
"@zevaui/mcp": minor
---

Add the `list_components` and `get_component` tools. Agents can now discover every component `@zevaui/components` ships, along with its variants, slots, class names and tokens. The server now depends on `@zevaui/components`, so installing it also installs that package and its React peers; no React code is loaded at runtime.
