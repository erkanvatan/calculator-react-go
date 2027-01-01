#!/bin/sh
# Appends the submitted prompt, or the answers to Claude's questions, to docs/prompts.md, wrapped at 120 characters.
# Words longer than that, such as URLs, stay whole.
# Messages from agents also arrive as prompts. Skip them, because the user did not write them.

# jq can exit with 2, which would make Claude Code block the prompt. Exit 1 only shows the error.
jq -r '
  def wrap: gsub("(?=.{121})(?<line>.{1,120}) +"; .line + "\n");
  def answers:
    .annotations as $annotations
    | .answers // {}
    | to_entries
    | map("Question: \(.key)\n\nAnswer: \(.value)" + ($annotations[.key].notes // "" | if . == "" then "" else "\n\nNotes: \(.)" end))
    | join("\n\n");
  if .hook_event_name == "PostToolUse" then .tool_response | answers else .prompt end
  | select(. != "" and (test("^\\s*<(agent-message|task-notification)[\\s>]") | not))
  | "\n## \(now | strflocaltime("%Y-%m-%d %H:%M"))\n\n\(wrap)"
' >> "$CLAUDE_PROJECT_DIR/docs/prompts.md" || exit 1
