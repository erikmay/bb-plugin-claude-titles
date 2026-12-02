Pick a Claude model as the writer of your thread titles and commit messages,
and keep that work on the Claude account you already use for Claude Code.

## What you get

A new choice, **Claude**, in Settings → AI services for thread titles and
commit messages. bb sends its own title and commit message prompts to it, and
the model you set (Claude Sonnet 5.5 by default) answers. Set it for one task,
both, or leave a task on Automatic.

## How it works

Each request runs Claude Code once on the machine that runs your bb server:
`claude --print` with no tools, no MCP servers, no project or user settings,
no saved session and low effort. The prompt goes in on stdin and the reply
comes back as the title or commit message. bb waits eight seconds for an
answer and drops a slower one.

Failed requests, such as a missing login or an unknown model, are written to
the plugin's log (`bb plugin logs claude-titles`), and the AI services page
shows the service as not ready when the `claude` command cannot be found.

## Requirements

- Claude Code installed on the bb server machine and signed in, or configured
  with an Anthropic API key. Claude Code is a separate install.
- A Claude account or Anthropic API usage: every title and commit message is
  one Claude request and counts against that account's limits or bill.
- Optional: a Base URL and auth token to send the requests through another
  route that serves Claude Code, such as bb's Account Pooler.

## Settings

Model, the path of the `claude` command, Base URL and Auth token (stored as a
secret). Reload the plugin after changing one.
