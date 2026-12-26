---
"@zevaui/constraints": minor
---

Added two helpers for interfaces that edit a theme by hand. `uncoveredPairWarnings(theme)` returns the low-contrast pairs `validateTheme()` does not check, for any theme and not only a fresh proposal. `toHex(color)` spells any readable color as six-digit hex, or returns `undefined`.
