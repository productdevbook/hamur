import { describe, expect, test } from "bun:test"
import { diagnostic } from "../shared/diagnostics/index.ts"
import { chooseFormat, detectReader, isFalsy, type Detection } from "./reader.ts"

function detect(env: Record<string, string | undefined>, stdout = false, stdin = false) {
  return detectReader({ env, stdin: { isTTY: stdin }, stdout: { isTTY: stdout }, stderr: { isTTY: stdout } })
}

const pick = ({ reader, reason, agent, ci }: Detection) => ({ reader, reason, agent, ci })

describe("detectReader", () => {
  test("rule 2: AI_AGENT names the agent up to its first underscore", () => {
    expect(pick(detect({ AI_AGENT: "claude-code_2-1-332_agent" }, true))).toEqual({
      reader: "agent",
      reason: "AI_AGENT",
      agent: "claude-code",
      ci: undefined,
    })
    expect(detect({ AI_AGENT: "github_copilot_vscode_agent" }).agent).toBe("github")
  })

  test("rule 1: a falsy AI_AGENT skips the agent markers but not CI", () => {
    for (const value of ["", "0", "false", "No", " OFF "]) {
      expect(detect({ AI_AGENT: value, CLAUDECODE: "1" }, true).reader).toBe("terminal")
      expect(detect({ AI_AGENT: value, AGENT: "1" }).reader).toBe("pipe")
      expect(detect({ AI_AGENT: value, GITHUB_ACTIONS: "true" }).reader).toBe("ci")
    }
  })

  test("rule 3: each strong marker is an agent, also on a TTY", () => {
    const cases: Array<[Record<string, string>, string, string]> = [
      [{ CLAUDECODE: "1" }, "claude-code", "CLAUDECODE"],
      [{ CODEX_THREAD_ID: "t" }, "codex", "CODEX_THREAD_ID"],
      [{ CODEX_SANDBOX: "seatbelt" }, "codex", "CODEX_SANDBOX"],
      [{ CODEX_CI: "1" }, "codex", "CODEX_CI"],
      [{ GEMINI_CLI: "1" }, "gemini", "GEMINI_CLI"],
      [{ CLINE_ACTIVE: "true" }, "cline", "CLINE_ACTIVE"],
      [{ OPENCODE: "1" }, "opencode", "OPENCODE"],
      [{ CURSOR_AGENT: "1" }, "cursor", "CURSOR_AGENT"],
      [{ CURSOR_EXTENSION_HOST_ROLE: "agent-exec" }, "cursor", "CURSOR_EXTENSION_HOST_ROLE"],
      [{ AUGMENT_AGENT: "1" }, "augment", "AUGMENT_AGENT"],
      [{ AMP_CURRENT_THREAD_ID: "T-1" }, "amp", "AMP_CURRENT_THREAD_ID"],
    ]
    for (const [env, agent, reason] of cases)
      expect(pick(detect(env, true))).toEqual({ reader: "agent", reason, agent, ci: undefined })
    expect(detect({ CURSOR_EXTENSION_HOST_ROLE: "user" }, true).reader).toBe("terminal")
    expect(detect({ CLAUDECODE: "0" }, true).reader).toBe("terminal")
  })

  test("every strong marker comes before every weak one: Codex in a Cursor terminal is codex", () => {
    expect(detect({ CURSOR_TRACE_ID: "x", CODEX_THREAD_ID: "t" }).agent).toBe("codex")
  })

  test("rule 4: CI, its provider, and a falsy CI that rules it out", () => {
    const providers: Array<[string, string]> = [
      ["GITHUB_ACTIONS", "github-actions"],
      ["GITLAB_CI", "gitlab"],
      ["CIRCLECI", "circleci"],
      ["BUILDKITE", "buildkite"],
      ["TF_BUILD", "azure-pipelines"],
      ["BITBUCKET_BUILD_NUMBER", "bitbucket"],
      ["JENKINS_URL", "jenkins"],
    ]
    for (const [name, ci] of providers)
      expect(pick(detect({ [name]: "x" }, true))).toEqual({ reader: "ci", reason: name, agent: undefined, ci })
    expect(pick(detect({ CI: "1" }))).toEqual({ reader: "ci", reason: "CI", agent: undefined, ci: "generic" })
    expect(detect({ CI: "false", GITHUB_ACTIONS: "true" }, true).reader).toBe("terminal")
    expect(detect({ CI: "" }).reader).toBe("pipe")
  })

  test("an agent on GitHub Actions is an agent", () => {
    expect(detect({ GITHUB_ACTIONS: "true", CI: "true", CLAUDECODE: "1" }).reader).toBe("agent")
    expect(detect({ GITHUB_ACTIONS: "true", AI_AGENT: "codex" }).reader).toBe("agent")
  })

  test("rule 5: a weak marker is an agent only off a TTY", () => {
    expect(pick(detect({ CURSOR_TRACE_ID: "x" }))).toEqual({
      reader: "agent",
      reason: "CURSOR_TRACE_ID",
      agent: "cursor",
      ci: undefined,
    })
    expect(detect({ GOOSE_TERMINAL: "1" }).agent).toBe("goose")
    expect(detect({ REPL_ID: "r" }).agent).toBe("replit")
    expect(detect({ AGENT: "1" }).agent).toBe("unknown")
    expect(detect({ CURSOR_TRACE_ID: "x" }, true).reader).toBe("terminal")
    expect(detect({ AGENT: "no" }).reader).toBe("pipe")
  })

  test("rules 6 and 7: a TTY is a terminal, anything else a pipe; the three TTYs are reported", () => {
    expect(pick(detect({}, true))).toEqual({
      reader: "terminal",
      reason: "stdout is a TTY",
      agent: undefined,
      ci: undefined,
    })
    expect(pick(detect({}))).toEqual({ reader: "pipe", reason: "stdout is not a TTY", agent: undefined, ci: undefined })
    expect(detect({}, true, true).tty).toEqual({ stdin: true, stdout: true, stderr: true })
  })

  test("falsy values", () => {
    for (const value of [undefined, "", "0", "false", "FALSE", "no", "off", " 0 "]) expect(isFalsy(value)).toBe(true)
    for (const value of ["1", "true", "yes", "x"]) expect(isFalsy(value)).toBe(false)
  })
})

describe("chooseFormat", () => {
  const terminal = detect({}, true)
  const agent = detect({ CLAUDECODE: "1" })
  const actions = detect({ GITHUB_ACTIONS: "true" })
  const gitlab = detect({ GITLAB_CI: "true" })

  test("the flag wins over HAMUR_FORMAT and the reader", () => {
    expect(chooseFormat("json", { HAMUR_FORMAT: "jsonl" }, agent)).toEqual({ format: "json" })
    expect(chooseFormat("text", {}, agent)).toEqual({ format: "text" })
  })

  test("HAMUR_FORMAT comes next; any other value is a warning and the reader decides", () => {
    expect(chooseFormat(undefined, { HAMUR_FORMAT: "jsonl" }, terminal)).toEqual({ format: "jsonl" })
    expect(chooseFormat(undefined, { HAMUR_FORMAT: "yaml" }, agent)).toEqual({
      format: "agent",
      warning: diagnostic("HAMUR_W0237", 'HAMUR_FORMAT "yaml" is not a format; use text, agent, json, jsonl or github'),
    })
  })

  test("the reader: an agent reads agent, GitHub Actions github, every other reader text", () => {
    expect(chooseFormat(undefined, {}, agent).format).toBe("agent")
    expect(chooseFormat(undefined, {}, actions).format).toBe("github")
    expect(chooseFormat(undefined, {}, gitlab).format).toBe("text")
    expect(chooseFormat(undefined, {}, terminal).format).toBe("text")
    expect(chooseFormat(undefined, {}, detect({})).format).toBe("text")
  })
})
