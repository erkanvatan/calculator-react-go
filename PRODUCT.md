# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

First: a reviewer who opens the app once, most likely on a laptop, to judge the work. The screen must make sense in
seconds. (The user confirmed the reviewer. The laptop is an assumption.)

Second: anyone who needs a quick sum, on a computer or a phone.

## Product Purpose

A full-stack calculator. The user types a whole expression, and a Go REST API does the math. It works when the answer
is right, errors are clear, and the screen and the code both look cared for.

## Positioning

It reads a whole expression, with brackets and the usual order of operations, instead of one operation at a time.
Every operation is a real API call. The frontend never does arithmetic itself.

## Operating Context

One screen. People type on a keyboard or press the keys on screen, often both in one expression.

## Capabilities and Constraints

- Works today: add, subtract, multiply, divide, brackets, negative numbers.
- Planned, not built: power, square root, percentage. The layout must have room for their keys.
- Out of scope: history, memory keys, accounts, scientific functions beyond the list above.
- An expression has at most 100 characters. An answer has at most 12 significant digits, or all its whole
  digits if there are more.
- An error keeps the expression on screen. A partial answer never shows.
- The redesign may change the look and how the screen works. `AGENTS.md` and the tests change with it.
- Frontend: React, TypeScript, plain CSS. No new dependency when a few lines will do.

## Brand Commitments

The name is "Calculator". There is no logo yet. A later slice makes one to fit this screen.

## Evidence on Hand

None. There are no users, quotes or numbers to show. Do not invent any.

## Product Principles

- The expression and its answer lead. Everything else serves them.
- A person who knows calculators knows this one at first sight.
- Say what went wrong in plain words, and let people fix it.
- The keyboard and the keys on screen are equals.

## Accessibility & Inclusion

- The input has a label. Results and errors are announced to screen readers.
- Usable at 320px wide. Touch targets are at least 44px. The input does not open the phone keyboard.
- Everything works from the keyboard. Enter and `=` submit, and Escape clears.
