---
name: Calculator
description: A familiar calculator, laid out wide, with nothing on screen that does not help.
colors:
  page: "#e9edf5"
  panel: "#ffffff"
  ink: "#1b2130"
  muted: "#4d566b"
  hint: "#687187"
  key: "#e8edf5"
  key-hover: "#dbe2ed"
  key-active: "#ccd5e4"
  command: "#d3dcef"
  command-hover: "#c4cfe7"
  command-active: "#b3c1df"
  hairline: "#dfe5f3"
  line: "#858fa6"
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
    lineHeight: 1.2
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
- **Hairline:** between the answer and the keys. **Line:** under the expression, dark enough to see without focus.
- **Error:** error text only.

**The One Navy Rule.** On the screen, only the equals key is filled with navy. Elsewhere navy is for symbols, the cursor
and focus.

## Typography

Figtree for everything, served from the app. The answer uses the font's normal digits, because the `1` of equal
width has a foot and looks like another font.

The answer shrinks to fit its box and never wraps. Small gaps split its thousands, and an exponent is raised. A
rounded answer has a small, muted `≈` in front. Operators in the expression have spaces around them, and lines break
there, not inside a number. A long expression shrinks too, down to 20px. Then it wraps to 3 lines,
or 2 where the screen is short, and after that it scrolls and its cut-off edge fades. Where space is short, sizes step
down: answer 88px, 72px or 48px, expression 28px, message 18px. Operators, `^` and equals are 38px, because symbols are
drawn smaller than digits. The root sign is a drawn icon like backspace, because the font does not have it. In the
expression it comes from the system font. `^` is moved down to the middle of its key.

## Layout

Six rows of four keys. Clear, the brackets and backspace are on top, then root, power, percent and divide. The digits
follow, with the other operators on the right. Undo is left of zero, and equals is in the bottom corner.

- **Wide** (over 480px, landscape): a panel up to 1040 by 600px. The keypad takes up to 440px.
- **Tall:** a 440px panel, with the answer above the keys. Key rows share the height that is left, from
  84px down to 44px, so equals stays on screen.
- **Phone** (up to 480px, or upright and up to 676px high): the panel fills the screen and the keys sit at the bottom.
- Phones, either way up, use a gap of 8px and an inset of 16px. On its side and up to 351px high, the panel fills the
  screen and the keys get 8px above and below.
- The smallest phones (up to 480px wide and 524px high) hide the title from view, to keep equals on screen.
- The answer area keeps its height when empty, so nothing moves when an answer arrives. The expression has room for all
  its lines from the start, or grows up into free space.

## Elevation & Depth

Flat. No shadows. The panel stands out by color alone.

## Shapes

Rounded corners: 28px on the panel, 16px on keys. One hairline divides the answer from the keys.
A 2px line under the expression turns navy while the field has the focus.

## Components

- **Keys:** darker on hover, darker again on press. Focus is a 3px navy ring, 2px outside the key. Undo is faded to half
  while there is nothing to undo, and after 200ms while the server works. The other keys still work then, so they do not
  fade. Keys that are not clear on their own have a hint on hover. In high contrast mode the icons use the system color.
- **Expression:** a plain text field, right-aligned, with only the line under it. Its label is there for screen
  readers only. The example in it, `Try (200 + 10%) × 2`, shows brackets and percent.
- **Help:** a 44px `?` key in the number key colors, on the title's line. Where the title is hidden, it sits to the left
  of the expression. It opens a white panel over the dimmed page, with small copies of the keys next to what they do. On a
  wide screen the keys are on the left and the keyboard is on the right. Its text is 16px.
- **Copied note:** a small label in the command key colors, at the bottom left of the answer. It fades out after 1.5
  seconds and moves nothing.
- **Message:** errors and the loading text sit right under the expression. An error says what to do next.

## Logo

A square root sign that is also a check mark: math, and the right answer. One white line with round ends, on a navy
square with rounded corners, like the equals key.

- The only file is `frontend/public/favicon.svg`. Use that one everywhere, never a copy.
- Navy almost disappears on a dark browser tab, so the white line must be clear without the square.
- It is for the browser tab and the README. It is not on the calculator screen, where it would be decoration.

## Do's and Don'ts

### Do:

- **Do** add new operation keys in the command style.
- **Do** keep the keys at least 44px in both directions. A tap anywhere above the keys focuses the text field.

### Don't:

- **Don't** add shadows, gradients, a second accent or decoration.
- **Don't** let an answer or an error move the keys, except for an error too long to fit.
