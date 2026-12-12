import { diagnostic } from "../shared/diagnostics/index.ts"

export type Reader = "terminal" | "agent" | "ci" | "pipe"

export interface Detection {
  reader: Reader
  /** The signal that decided: "AI_AGENT", "CLAUDECODE", "GITHUB_ACTIONS", "CI", "stdout is a TTY", "stdout is not a TTY". */
  reason: string
  /** For an agent: the id of `AGENT_MARKERS`, the slug of `AI_AGENT`, or "unknown". */
  agent?: string
  /** For CI: "github-actions", "gitlab", "circleci", "buildkite", "azure-pipelines", "bitbucket", "jenkins", "generic". */
  ci?: string
  tty: { stdin: boolean; stdout: boolean; stderr: boolean }
}

export interface DetectInput {
  env: Record<string, string | undefined>
  stdin: { isTTY?: boolean }
  stdout: { isTTY?: boolean }
  stderr: { isTTY?: boolean }
}

export interface AgentMarker {
  agent: string
  /** Set only while the agent runs a command; `value` when only that value counts. */
  strong: ReadonlyArray<{ name: string; value?: string }>
  /** Can sit in a person's shell, so it counts only when stdout is not a TTY. */
  weak: readonly string[]
}

export const AGENT_MARKERS: readonly AgentMarker[] = [
  { agent: "claude-code", strong: [{ name: "CLAUDECODE" }], weak: [] },
  { agent: "codex", strong: [{ name: "CODEX_THREAD_ID" }, { name: "CODEX_SANDBOX" }, { name: "CODEX_CI" }], weak: [] },
  { agent: "gemini", strong: [{ name: "GEMINI_CLI" }], weak: [] },
  { agent: "cline", strong: [{ name: "CLINE_ACTIVE" }], weak: [] },
  { agent: "opencode", strong: [{ name: "OPENCODE" }], weak: [] },
  {
    agent: "cursor",
    strong: [{ name: "CURSOR_AGENT" }, { name: "CURSOR_EXTENSION_HOST_ROLE", value: "agent-exec" }],
    weak: ["CURSOR_TRACE_ID"],
  },
  { agent: "augment", strong: [{ name: "AUGMENT_AGENT" }], weak: [] },
  { agent: "amp", strong: [{ name: "AMP_CURRENT_THREAD_ID" }], weak: [] },
  { agent: "goose", strong: [], weak: ["GOOSE_TERMINAL"] },
  { agent: "replit", strong: [], weak: ["REPL_ID"] },
  { agent: "unknown", strong: [], weak: ["AGENT"] },
]

const CI_MARKERS: ReadonlyArray<[string, string]> = [
  ["GITHUB_ACTIONS", "github-actions"],
  ["GITLAB_CI", "gitlab"],
  ["CIRCLECI", "circleci"],
  ["BUILDKITE", "buildkite"],
  ["TF_BUILD", "azure-pipelines"],
  ["BITBUCKET_BUILD_NUMBER", "bitbucket"],
  ["JENKINS_URL", "jenkins"],
]

const FALSY = new Set(["", "0", "false", "no", "off"])

/** Unset, empty, or `0`, `false`, `no` or `off` in any case. */
export const isFalsy = (value: string | undefined): boolean =>
  value === undefined || FALSY.has(value.trim().toLowerCase())

const isSet = (value: string | undefined): boolean => value !== undefined && value !== ""

/** Who reads this run's output; reads `env` when called and writes nothing. */
export function detectReader(input: DetectInput): Detection {
  const { env } = input
  const tty = {
    stdin: input.stdin.isTTY === true,
    stdout: input.stdout.isTTY === true,
    stderr: input.stderr.isTTY === true,
  }
  const optedOut = env.AI_AGENT !== undefined && isFalsy(env.AI_AGENT)
  if (!optedOut && !isFalsy(env.AI_AGENT)) {
    const slug = env.AI_AGENT!.trim().split("_")[0]!
    return { reader: "agent", reason: "AI_AGENT", agent: slug || "unknown", tty }
  }
  if (!optedOut)
    for (const { agent, strong } of AGENT_MARKERS)
      for (const { name, value } of strong) {
        const given = env[name]
        if (value === undefined ? !isFalsy(given) : given?.trim() === value)
          return { reader: "agent", reason: name, agent, tty }
      }
  const ciRuledOut = env.CI !== undefined && isFalsy(env.CI)
  if (!ciRuledOut) {
    const found = CI_MARKERS.find(([name]) => isSet(env[name]))
    if (found) return { reader: "ci", reason: found[0], ci: found[1], tty }
    if (!isFalsy(env.CI)) return { reader: "ci", reason: "CI", ci: "generic", tty }
  }
  if (!optedOut && !tty.stdout)
    for (const { agent, weak } of AGENT_MARKERS)
      for (const name of weak) if (!isFalsy(env[name])) return { reader: "agent", reason: name, agent, tty }
  if (tty.stdout) return { reader: "terminal", reason: "stdout is a TTY", tty }
  return { reader: "pipe", reason: "stdout is not a TTY", tty }
}

export type OutputFormat = "text" | "agent" | "json" | "jsonl" | "github"

export const OUTPUT_FORMATS: readonly OutputFormat[] = ["text", "agent", "json", "jsonl", "github"]

export const isOutputFormat = (value: unknown): value is OutputFormat =>
  typeof value === "string" && (OUTPUT_FORMATS as readonly string[]).includes(value)

/** `--format`, then `HAMUR_FORMAT`, then the reader; a flag that is no format is left to the caller and skipped here. */
export function chooseFormat(
  flag: string | undefined,
  env: Record<string, string | undefined>,
  detection: Detection,
): { format: OutputFormat; warning?: string } {
  if (isOutputFormat(flag)) return { format: flag }
  const fromEnv = env.HAMUR_FORMAT
  let warning: string | undefined
  if (fromEnv !== undefined && fromEnv !== "") {
    if (isOutputFormat(fromEnv)) return { format: fromEnv }
    warning = diagnostic(
      "HAMUR_W0237",
      `HAMUR_FORMAT ${JSON.stringify(fromEnv)} is not a format; use text, agent, json, jsonl or github`,
    )
  }
  const format: OutputFormat =
    detection.reader === "agent"
      ? "agent"
      : detection.reader === "ci" && detection.ci === "github-actions"
        ? "github"
        : "text"
  return warning === undefined ? { format } : { format, warning }
}
