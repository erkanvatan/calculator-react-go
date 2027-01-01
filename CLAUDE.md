# CLAUDE.md

The project spec and rules are in @AGENTS.md

## Claude specific

- A hook in `.claude/settings.json` logs every user prompt, and every answer to a question from Claude, to
  `docs/prompts.md`. Do not log them by hand.
  Git ignores that file, so never commit it.
