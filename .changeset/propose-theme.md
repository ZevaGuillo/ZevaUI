---
"@zevaui/constraints": minor
---

Add `proposeTheme()`, which derives a full color theme from one brand color. The brand color is kept exactly as given, everything else is moved only as far as the contrast contract requires, and the result reports each adjustment. Its `warnings` cover the pairs `validateTheme` does not check, such as inverse text on the accent.
