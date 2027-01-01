---
name: Calculator
description: A familiar calculator, laid out wide, with nothing on screen that does not help.
colors:
  page: "#e9edf5"
  panel: "#ffffff"
  ink: "#1b2130"
  muted: "#4d566b"
  hint: "#687187"
  key: "#f1f4f9"
  key-hover: "#e5eaf3"
  key-active: "#d6ddeb"
  command: "#dfe5f3"
  command-hover: "#d0d9ed"
  command-active: "#bfcbe5"
  navy: "#22336b"
  navy-hover: "#2f4488"
  navy-active: "#17244f"
  error: "#b3261e"
typography:
  answer:
    fontFamily: "Figtree, system-ui, sans-serif"
    fontSize: "128px"
    fontWeight: 500
    lineHeight: 1.1
    fontFeature: "tnum"
  expression:
    fontFamily: "Figtree, system-ui, sans-serif"
    fontSize: "34px"
    fontWeight: 400
    lineHeight: 1.4
  key:
    fontFamily: "Figtree, system-ui, sans-serif"
    fontSize: "30px"
    fontWeight: 500
    lineHeight: 1
  title:
    fontFamily: "Figtree, system-ui, sans-serif"
    fontSize: "22px"
    fontWeight: 600
    lineHeight: 1.2
  message:
    fontFamily: "Figtree, system-ui, sans-serif"
    fontSize: "22px"
    fontWeight: 500
    lineHeight: 1.4
rounded:
  key: "16px"
  panel: "28px"
spacing:
  gap: "12px"
  inset: "32px"
components:
  key:
    backgroundColor: "{colors.key}"
    textColor: "{colors.ink}"
    typography: "{typography.key}"
    rounded: "{rounded.key}"
  key-command:
    backgroundColor: "{colors.command}"
    textColor: "{colors.navy}"
    typography: "{typography.key}"
    rounded: "{rounded.key}"
  key-equals:
    backgroundColor: "{colors.navy}"
    textColor: "{colors.panel}"
    typography: "{typography.key}"
    rounded: "{rounded.key}"
---

# Design System: Calculator

## Overview

It looks like the calculator people already know. On a wide screen the answer is on the left and the keys are on the
right, so the answer gets as much room as the keypad. The user asked for simple and familiar, not fancy.

The values live in `frontend/src/calculator/calculator.css`.

## Colors

Blue-grays, and one navy.

- **Page** and **Panel:** the pale page and the one white panel on it.
- **Ink:** the answer, the title and the number keys. **Muted:** the expression. **Hint:** the placeholder.
- **Key** and **Command:** number keys are paler than the keys that do something.
- **Error:** error text only.

**The One Navy Rule.** Only the equals key is filled with navy. Elsewhere navy is for symbols, the cursor and focus.

## Typography

Figtree for everything, served from the app. The answer uses digits of equal width.

The answer shrinks to fit its box and never wraps. Small gaps split its thousands, and an exponent is raised. A long
expression shrinks too, down to 20px, and then its cut-off edge fades. Where space is short, sizes step
down: answer 88px or 72px, expression 28px, message 18px. Operators, `^` and equals are 38px, because symbols are
drawn smaller than digits. The root sign is a drawn icon like backspace, because the font does not have it.

## Layout

Six rows of four keys. Clear, the brackets and backspace are on top, then root, power, percent and divide. The digits
follow, with the other operators on the right. Zero is two keys wide, and equals is in the bottom corner.

- **Wide** (over 480px, landscape): a panel up to 1040 by 600px. The keypad takes up to 440px.
- **Tall:** a 440px panel, with the answer above the keys. Key rows share the height that is left, from
  84px down to 44px, so equals stays on screen.
- **Phone** (up to 480px, or upright and up to 676px high): the panel fills the screen and the keys sit at the bottom.
- Phones, either way up, use a gap of 8px and an inset of 16px. On its side and up to 351px high, the panel fills the
  screen and the keys get 8px above and below.
- The answer area keeps its height when empty, so nothing moves when an answer arrives.

## Elevation & Depth

Flat. No shadows. The panel stands out by color alone.

## Shapes

Rounded corners: 28px on the panel, 16px on keys. One hairline, in the command color, divides the answer from the keys.
A 2px line under the expression, in the same color, turns navy while the field has the focus.

## Components

- **Keys:** darker on hover, darker again on press. Focus is a 3px navy ring, 2px outside the key. While the server
  works, keys fade to half after 200ms, except clear, which stops the work.
- **Expression:** a plain text field, right-aligned, with only the line under it. Its label is there for screen
  readers only.
- **Message:** errors and the loading text sit right under the expression. An error says what to do next.

## Do's and Don'ts

### Do:

- **Do** add new operation keys in the command style.
- **Do** keep the keys and the text field at least 44px in both directions.

### Don't:

- **Don't** add shadows, gradients, a second accent or decoration.
- **Don't** let an answer or an error move the keys, except for an error too long to fit.
