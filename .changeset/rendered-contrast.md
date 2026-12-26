---
"@zevaui/constraints": patch
---

`proposeTheme()` now clears each contrast floor after 8-bit rounding too. Colors solved to sit exactly on a floor could render just below it, such as a 4.5:1 link measuring 4.49:1 in the browser.
