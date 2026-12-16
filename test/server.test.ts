// The AI service against the fake plugin host, with a stand-in `claude`
// executable that reports what it was given.
import * as fs from "node:fs"
import * as os from "node:os"
import * as path from "node:path"
import { fileURLToPath } from "node:url"
import { createFakePluginHost, experimental_scanPublicSdkOnly } from "@get-bb/plugin-sdk/testing"
import { afterEach, beforeEach, describe, expect, it } from "vitest"
import plugin from "../server.js"

const packageRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..")

interface FakeClaudeReply {
  args: string[]
  input: string
  env: Record<string, string | null>
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

function parseFakeReply(raw: string): FakeClaudeReply {
  const parsed: unknown = JSON.parse(raw)
  if (!isRecord(parsed)) throw new Error("Expected JSON object from fake claude")
  if (!Array.isArray(parsed.args) || !parsed.args.every((item): item is string => typeof item === "string")) {
    throw new Error("Expected string[] args from fake claude")
  }
  if (typeof parsed.input !== "string") throw new Error("Expected string input from fake claude")
  if (!isRecord(parsed.env)) throw new Error("Expected env object from fake claude")
  const env: Record<string, string | null> = {}
  for (const [key, value] of Object.entries(parsed.env)) {
    if (value !== null && typeof value !== "string") {
      throw new Error(`Expected string | null env value for ${key}`)
    }
    env[key] = value
  }
  return { args: parsed.args, input: parsed.input, env }
}

const FAKE_CLAUDE = `#!/usr/bin/env node
const args = process.argv.slice(2);
if (args[0] === "--version") {
  console.log("1.0.0 (Claude Code)");
  process.exit(0);
}
let input = "";
process.stdin.setEncoding("utf8");
process.stdin.on("data", (chunk) => (input += chunk));
process.stdin.on("end", () => {
  if (input.includes("fail")) {
    console.error("Invalid API key");
    process.exit(1);
  }
  if (input.includes("slow")) {
    setTimeout(() => {}, 60_000);
    return;
  }
  const env = {};
  for (const name of ["CLAUDECODE", "CLAUDE_CODE_SESSION_ID", "ANTHROPIC_BASE_URL", "ANTHROPIC_AUTH_TOKEN"]) {
    env[name] = process.env[name] ?? null;
  }
  console.log("  " + JSON.stringify({ args, input, env }) + "  ");
});
`

let root: string
let claudePath: string
const savedEnv = { ...process.env }

beforeEach(() => {
  root = fs.mkdtempSync(path.join(os.tmpdir(), "claude-titles-"))
  claudePath = path.join(root, "claude")
  fs.writeFileSync(claudePath, FAKE_CLAUDE, { mode: 0o755 })
  // As if bb itself ran inside a Claude Code session.
  process.env.CLAUDECODE = "1"
  process.env.CLAUDE_CODE_SESSION_ID = "parent-session"
  delete process.env.ANTHROPIC_BASE_URL
  delete process.env.ANTHROPIC_AUTH_TOKEN
})

afterEach(() => {
  process.env = { ...savedEnv }
  fs.rmSync(root, { recursive: true, force: true })
})

async function setup(settings: Record<string, string> = {}) {
  const { bb, harness } = createFakePluginHost({
    pluginId: "claude-titles",
    settings: { claudePath, ...settings }
  })
  await plugin(bb)
  const [service] = harness.inspection.registrations.aiServiceRegistrations
  if (service === undefined) throw new Error("no AI service registered")
  return { harness, service }
}

const options = () => ({ signal: new AbortController().signal })

describe("claude AI service", { timeout: 20_000 }, () => {
  it("registers one text service named after the model", async () => {
    const { harness, service } = await setup()
    expect(harness.inspection.registrations.aiServiceRegistrations).toHaveLength(1)
    expect(service.id).toBe("claude")
    expect(service.displayName).toBe("Claude (claude-sonnet-5-5)")
    expect(service.complete).toBeTypeOf("function")
    expect(service.transcribe).toBeUndefined()
  })

  it("runs claude --print with the prompt on stdin and returns its trimmed reply", async () => {
    const { service } = await setup({ model: "claude-haiku-5" })
    const reply = parseFakeReply(await service.complete!("Name this thread", options()))
    expect(reply.input).toBe("Name this thread")
    expect(reply.args).toEqual(expect.arrayContaining(["--print", "--no-session-persistence", "--disable-slash-commands"]))
    expect(reply.args[reply.args.indexOf("--model") + 1]).toBe("claude-haiku-5")
    expect(reply.args[reply.args.indexOf("--tools") + 1]).toBe("")
    expect(reply.args[reply.args.indexOf("--setting-sources") + 1]).toBe("")
    expect(reply.env).toEqual({
      CLAUDECODE: null,
      CLAUDE_CODE_SESSION_ID: null,
      ANTHROPIC_BASE_URL: null,
      ANTHROPIC_AUTH_TOKEN: null
    })
  })

  it("routes through the configured base URL and token", async () => {
    const { service } = await setup({ baseUrl: "http://127.0.0.1:9/pool", authToken: "test-token" })
    const reply = parseFakeReply(await service.complete!("hi", options()))
    expect(reply.env.ANTHROPIC_BASE_URL).toBe("http://127.0.0.1:9/pool")
    expect(reply.env.ANTHROPIC_AUTH_TOKEN).toBe("test-token")
  })

  it("rejects with claude's error and records it in the plugin log", async () => {
    const { harness, service } = await setup()
    await expect(service.complete!("please fail", options())).rejects.toThrow("claude exited with code 1: Invalid API key")
    expect(harness.inspection.logEntries.some((entry) => entry.level === "warn" && entry.message.includes("Invalid API key"))).toBe(true)
  })

  it("stops claude when bb stops waiting", async () => {
    const { harness, service } = await setup()
    await expect(service.complete!("slow", { signal: AbortSignal.timeout(300) })).rejects.toThrow()
    expect(harness.inspection.logEntries.some((entry) => entry.level === "info" && entry.message.includes("bb stopped waiting"))).toBe(true)
  })

  it("reports ready only when the claude command runs", async () => {
    expect(await (await setup()).service.status!()).toEqual({ ready: true })
    const missing = path.join(root, "missing-claude")
    expect(await (await setup({ claudePath: missing })).service.status!()).toEqual({
      ready: false,
      message: `Claude Code command "${missing}" was not found on the bb server`
    })
  })

  it("imports only public SDK surfaces", () => {
    const scan = experimental_scanPublicSdkOnly(packageRoot, {
      allow: [/^vite-plus$/, /^vitest(\/|$)/]
    })
    expect(scan.violations).toEqual([])
    expect(scan.privateDependencies).toEqual([])
  })
})
