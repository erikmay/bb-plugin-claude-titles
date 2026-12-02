Have a Claude model name your threads.

## What you get

An AI service bb can pick for thread titles and commit messages. It answers
with the Claude model you choose (Claude Sonnet 5.5 by default) by running
Claude Code once per request on the bb server machine.

## Setup

1. Make sure the `claude` command works on the bb server machine, or set
   **Base URL** and **Auth token** to a route that serves Claude Code, such as
   the Account Pooler's.
2. Pick the service: `bb settings ai-services set thread-title claude --plugin claude-titles`.

## How it works

Each request runs `claude --print` with no tools, no project settings, and low
effort, and returns its text. Requests count against the Claude account that
serves them. bb gives a title five seconds; a slower answer is dropped.
