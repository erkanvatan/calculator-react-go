# AI prompts

The prompts I gave Claude Code while building this calculator, in order, from the first brief to the last feature.

- **Claude asked** and **I answered** mark a question from Claude Code and my reply. `(Recommended)` marks the option that
  Claude suggested.
- A prompt that starts with `/` runs a Claude Code skill, a saved set of instructions.
- A slice is one small step of the build plan in [`plan.md`](plan.md).

## Contents

1. [Specification and plan](#1-specification-and-plan)
2. [Core calculator](#2-core-calculator)
3. [Redesign and first critique](#3-redesign-and-first-critique)
4. [Advanced operations](#4-advanced-operations)
5. [Critique and refinement](#5-critique-and-refinement)
6. [Delivery](#6-delivery)

## 1. Specification and plan

**Result:** the spec (`AGENTS.md`), the build plan (`docs/plan.md`) and the Claude Code setup.

**Commits:** `08bb502`, `1cafc3a`

### Project brief

> Fill in @AGENTS.md and @docs/plan.md based on the objective and requirements below.
>
> # Objective
>
> Build a full-stack calculator application with a React frontend and a backend microservice. The frontend should consume
> the backend API to perform basic and advanced arithmetic operations. Focus on clean design, maintainable code, and
> testable architecture.
>
> ## Requirements
>
> Functional Operations:
>
> -   Addition, Subtraction, Multiplication, Division
> -   Optional: Exponentiation, Square Root, Percentage
>
> Frontend (React):
>
> -   Intuitive UI for entering input and displaying results
> -   Input validation and error handling
> -   Responsive design (basic mobile support)
>
> Backend (REST API):
>
> -   Expose endpoints for calculator operations
> -   Validate input and handle edge cases (division by zero, invalid data)
> -   Return results in JSON format
>
> Non-Functional:
>
> -   Clean, readable, and idiomatic code (frontend and backend)
> -   Unit tests covering key functionality for both layers
> -   Dockerfile for full-stack deployment
> -   Implement features in small slices. After each slice, run `/simplify` and `/code-review`.
> -   Use the `/frontend-design` skill when building new UI.
> -   Work in feature branches. Commit with the `git-commit` skill, then rebase the branch onto `main` and merge it with
>    `git merge --ff-only`, so history stays a straight line with no merge commit.
>
> Constraints:
>
> -   Frontend: React (TypeScript)
> -   Backend: Go

### Scope decisions

> **Claude asked:** How should the calculator screen work? This shapes the backend too.
>
> **I answered:** Full expression
>
> **Claude asked:** What shape should the backend API have?
>
> **I answered:** One per operation
>
> **Claude asked:** The brief marks power, square root and percentage as optional. Build them?
>
> **I answered:** Yes, all three (Recommended)
>
> **Claude asked:** What should percentage mean?
>
> **I answered:** Divide by 100

### Who reads the expression

> **Claude asked:** You picked typing a full expression, like 2 + 3 * 4, and also one endpoint per operation. Those clash: an
> expression mixes many operations. Who should read the expression?
>
> **I answered:** Frontend reads it

### Plan the logo

> In @docs/plan.md, add a step before the README: create a logo with the `/logo-design` skill. Use the logo as the
> favicon and in the README.

### Plan the README

> In @docs/plan.md, specify that the README is created with the `/create-readme` skill.

### Plan the demo

> In @docs/plan.md, add a step after the README: use the `/demo-gif` skill to create a WebP demo, and add it to the
> README. Also add a Makefile target, so the demo can be recorded again later if needed.

### Slice 0: first commit

> Implement slice 0.

### Improve the project instructions

> /claude-md-management:claude-md-improver

## 2. Core calculator

**Result:** slices 1 to 4. The four basic operations work from the API to the screen.

**Commits:** `5df7d71`, `e6478ef`, `a8cb176`, `6cf64c6`

### Slice 1: basic operations API

> Implement slice 1.

### Slice 2: expression parser

> Implement slice 2.

### Slice 3: answers from the API

> Implement slice 3.

### Slice 4: calculator screen

> Implement slice 4.

### Visual direction

> **Claude asked:** Which look do you want for the calculator screen?
>
> **I answered:** Maths notebook (Recommended)

## 3. Redesign and first critique

**Result:** slices 4.1 and 4.2. A new look, and fixes for what the design critique found.

**Commits:** `8cd2d7f`, `d9a145d`, `899e2ec`

### Redesign the screen

> /impeccable redesign

### Redesign goals

> **Claude asked:** Who should the new calculator screen work for first?
>
> **I answered:** A reviewer (Recommended)
>
> **Claude asked:** The screen today looks like squared math paper with blue ink. How much of it may I change?
>
> **I answered:** The look and how it works

### Show × for a typed *

> When the user types `*` on the keyboard, show the same `×` symbol that the on-screen multiply key produces.

### Design critique

> /impeccable critique

### Which findings to fix

> **Claude asked:** The critique found 2 big problems: the next key after an answer ignores the answer (2+3 = 5, then ×4 gives 14,
> not 20), and typing = on a real keyboard gives an error. It also found 21 smaller ones. What should I fix now?
>
> **I answered:** All 23

## 4. Advanced operations

**Result:** slices 5 and 6. Power, square root and percentage.

**Commits:** `d557c78`, `12af509`

### Slice 5: advanced operations API

> Implement slice 5.

### Slice 6: advanced operations on screen

> Implement slice 6.

### Keypad decisions

> **Claude asked:** There are 3 new keys (√, ^, %). That makes 23 keys, but six rows of four hold 24. So one key must be double
> wide. Which layout do you want?
>
> **I answered:** Wide 0 (Recommended)
>
> **Claude asked:** When someone taps the √ key, what should show up in the expression?
>
> **I answered:** sqrt( (Recommended)
>
> **Claude asked:** The on-screen backspace key removes one character. After the √ key adds "sqrt(", that takes 5 taps to undo.
> Should one tap remove all of it?
>
> **I answered:** One tap (Recommended)

## 5. Critique and refinement

**Result:** slices 6.1 to 6.7. Repeated rounds of critique, a decision on what to fix, and the fixes.

**Commits:** `97c9730`, `e321e78`, `5689653`, `8ea8c86`, `9a353fe`, `d7bc9cb`, `6e15450`

### Design critique

> /impeccable critique

### Which findings to fix

> **Claude asked:** The critique found 18 problems: 1 to fix first (Ctrl+Z breaks the sum), 6 worth fixing and 11 small ones.
> Which should I fix now, on a new branch?
>
> **I answered:** Fix all of them, and follow these rules:
>
> - After a `+` or `-`, percent takes a percentage of the first number.
> - Add an undo button to the UI.
> - Show `√` instead of `sqrt`. When the user types `sqrt(`, turn it into `√` in the expression, and let one Backspace
>   delete it.
> - Accept `sqrt(` in any mix of capitals, such as `SQRT(` or `sQrT(`.

### Design critique

> /impeccable critique

### Which findings to fix

> **Claude asked:** The critique found 1 bug that can give a wrong answer (keys pressed during a sum get lost), 6 problems worth
> fixing, and 13 small ones. What should I fix now?
>
> **I answered:** Fix the bug and the 6 problems. Also, typing `sqrt` on the keyboard should produce `√(` with the
> opening parenthesis, the same as pressing the square root key in the UI.

### Keep the expression after a reload

> Add a feature: a reload currently loses the expression. Keep the current text in `sessionStorage`, the browser's
> store for a single tab.

### Design critique

> /impeccable critique

### Which findings to fix

> **Claude asked:** The critique found 5 problems worth fixing and 13 small ones. Which should I fix now?
>
> **I answered:** Fix the five. For hints on phones, add a `?` button that shows the needed information, such as the
> keyboard shortcuts and how the buttons work. Include it in the desktop UI too. Also note in `AGENTS.md` that there
> is no redo button.

### Bug report: double operator

> The fix for double operators does not work for `5 + -`. The `+` is still there.

### Design critique

> /impeccable critique

### Which findings to fix

> **Claude asked:** Which problems should I fix now? The two big ones are: typing breaks after you click outside the help, and 100
> − 99.99 − 0.01 shows a tiny number, not 0. The second fix changes the Go add and subtract, and the "raw value" rule in
> AGENTS.md.
>
> **I answered:** The 2 big + 5 medium (Recommended)

### Bug report: root of a result

> Fix a bug: pressing the square root key after a result erases the result. It should put the result inside the square
> root instead.

### Design critique

> /impeccable critique

### Which findings to fix

> **Claude asked:** The critique found 18 small things and nothing serious. Which ones should I fix now?
>
> **I answered:** Only fix the "C to stop" hint and the odd "1".

## 6. Delivery

**Result:** slices 7 to 10.2. The Docker image, CI, logo, README, demo and coverage report.

**Commits:** `45918b0`, `cca5e53`, `ce3b107`, `38105fa`, `365785c`, `8fe59ba`, `3eec0a0`, `a306dd0`,
`8ca2176`

### Slice 7: Docker

> Implement slice 7.

### Numbering rule for added slices

> Slices added after the main slices should get subnumbers, such as 4.1. Add this rule to `AGENTS.md` and update the
> current `plan.md` to match.

### CI pipeline for the image

> Add a CI pipeline that runs the tests on every push to the main branch. Only if they pass, build the Docker image and
> push it to `ghcr.io`.

### Slice 8: logo

> Implement slice 8.

### Slice 9: README

> Implement slice 9.

### Slice 10: demo

> Implement slice 10. Also show a slow connection in the demo.

### Demo decisions

> **Claude asked:** What should the slow connection part of the demo show? The app shows "Calculating…" while it waits. It also
> keeps the keys you type in that time, and plays them back when the answer lands.
>
> **I answered:** Keep typing while it waits (Recommended)
>
> **Claude asked:** How should people know that the connection is slow on purpose? Without a hint, the app may just look slow.
>
> **I answered:** Small label in the video (Recommended)

### Show more in the demo

> In the keyboard section of the demo, add a text label at the top, like the one for the slow connection. Also show
> the responsive design in the demo.

### ARM build

> Also add an ARM build to the CI pipeline, and update the README.

### Coverage report

> Add a coverage report under `docs`.
