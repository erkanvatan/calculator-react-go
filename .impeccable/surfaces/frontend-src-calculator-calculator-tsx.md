---
version: 1
slug: "frontend-src-calculator-calculator-tsx"
primary_target: "frontend/src/calculator/Calculator.tsx"
related_targets: []
---

# Calculator screen

- **Scope:** the one screen of the app, `/`.
- **Mode:** Operate.
- **Audience and job:** a reviewer on a laptop who judges it in seconds; then anyone with a quick sum, on any screen.
- **Constraints:** the rules under "Frontend behavior" in `AGENTS.md`. Behavior stays as it is; only the look changes.
- **What would feel wrong:** anything too fancy. The user said: "I liked the usual from before", "I don't want too
  exquisite designs".
- **Open:** keys for power, square root and percentage come in a later slice, as one more row.

## Direction contract

- **THESIS:** The familiar calculator, laid out wide so the answer gets as much room as the keys. It refuses to
  decorate.
- **OWN-WORLD:** Pale blue-gray page, one white rounded panel, soft square keys in two tints, one navy key. Figtree in
  two weights. No shadow, no second accent.
- **STORY:** The visitor sees a calculator, types or taps a whole expression, presses equals and reads one big answer.
- **FIRST VIEWPORT:** A 1040 by 600 panel in the middle of the page. Left: the name on top, the expression and the big
  answer at the bottom right. A hairline. Right: a 4 by 5 keypad, with the navy equals key in the bottom corner. On a
  tall or narrow screen the answer goes above the keys, and on a phone the panel fills the screen.
- **FORM:** "Side by side", a grounded card the user picked from the safer re-roll (round 2, no assigned index).
  seed:67e94b03ff5b0d7b
- **FINISH:** "unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance"
