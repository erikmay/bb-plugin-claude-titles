# bb-plugin-claude-titles

Registers a bb AI service that writes thread titles and commit messages with a
Claude model by running Claude Code (`claude --print`) on the bb server.

```sh
bb plugin install .
bb settings ai-services set thread-title claude --plugin claude-titles
```

Settings: `model` (default `claude-sonnet-5-5`), `claudePath`, `baseUrl`,
`authToken` (secret). Reload the plugin after changing one.
