#!/bin/sh
# Appends the submitted prompt to docs/prompts.md, wrapped at 120 characters.
# Words longer than that, such as URLs, stay whole.

# jq can exit with 2, which would make Claude Code block the prompt. Exit 1 only shows the error.
jq -r '
  def wrap: gsub("(?=.{121})(?<line>.{1,120}) +"; .line + "\n");
  "\n## \(now | strflocaltime("%Y-%m-%d %H:%M"))\n\n\(.prompt | wrap)"
' >> "$CLAUDE_PROJECT_DIR/docs/prompts.md" || exit 1
