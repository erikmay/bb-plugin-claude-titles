# bb-plugin-claude-titles

A [bb](https://getbb.app) plugin that registers an AI service bb can use for
thread titles and commit messages. Each request runs Claude Code once
(`claude --print`) on the bb server machine and returns the reply of the Claude
model you choose (Claude Sonnet 5.5 by default).

## Requirements

- bb 0.51 or later.
- [Claude Code](https://github.com/anthropics/claude-code) installed
  on the machine that runs the bb server, and signed in to a Claude account or
  configured with an API key. Every title and commit message is one Claude
  request and counts against that account's usage or API bill.
- Instead of the machine's own login, requests can go through a Base URL and
  auth token, such as bb's Account Pooler route.

## Install and select

```sh
bb plugin install claude-titles   # from the bb-community catalog, once listed
# or: bb plugin install git:https://github.com/erikmay/bb-plugin-claude-titles.git
bb settings ai-services set thread-title claude --plugin claude-titles
bb settings ai-services set commit-message claude --plugin claude-titles
bb settings ai-services test thread-title
```

Or pick **Claude** in Settings → AI services. With a task set to Automatic, bb
uses the first ready service, starting with bb cloud.

## Settings

| Setting | Default | Purpose |
|---|---|---|
| `model` | `claude-sonnet-5-5` | Claude model id passed to `claude --model` |
| `claudePath` | `claude` | The Claude Code executable on the bb server machine |
| `baseUrl` | empty | Optional `ANTHROPIC_BASE_URL`, such as the Account Pooler route; empty uses the machine's own Claude login |
| `authToken` | empty | Optional `ANTHROPIC_AUTH_TOKEN` for the base URL (stored as a bb secret) |

```sh
bb plugin config claude-titles set model claude-haiku-5-5
bb plugin reload claude-titles
```

The plugin reads its settings when it loads, so reload it after a change.

## How it works

Each request runs `claude --print` in a temporary directory with no tools, no
MCP servers, no slash commands, no project or user settings, no saved session
and low effort, passes bb's prompt on stdin and returns the trimmed reply.
Variables of a surrounding Claude Code session (such as `CLAUDECODE`) are
removed so the run is independent.

bb waits eight seconds for a title or commit message and drops a slower
answer. Failed requests and requests bb stopped waiting for are written to the
plugin log:

```sh
bb plugin logs claude-titles
```

## Development

```sh
npm install
npm run typecheck && npm test   # fake plugin host + stand-in claude executable
npm run build                   # bb plugin build
bb plugin install .             # or: bb plugin reload claude-titles
```

## License

MIT, see [LICENSE](LICENSE).
