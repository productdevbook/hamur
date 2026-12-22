import { isAbsolute, relative, resolve, sep } from "node:path"
import pkg from "../../package.json" with { type: "json" }
import {
  consoleToStderr,
  createConsoleSink,
  addBuildLogSink,
  setBuildDefaultSink,
  type LogSinkFactory,
  toJsonObject,
  useColor,
  type LogRecord,
  type LogSink,
} from "../log/index.ts"
import { recordDiagnostic, rowOf, sameDiagnostic, toDiagnostic, withRow, type Diagnostic } from "./diagnostic.ts"
import { diagnostic as diagnosticText, diagnosticURL, type DiagnosticText } from "../shared/diagnostics/index.ts"
import type { PromptIO } from "./prompt.ts"
import type { Detection, OutputFormat } from "./reader.ts"
import { drainAndExit } from "./exit.ts"
import { CliError } from "./types.ts"

/** Where the CLI writes, and what it reads to decide how; a test passes a fake terminal. */
export interface Io {
  out(line: string): void
  err(line: string): void
  /** Text to stderr as it is, for a line rewritten in place; none set when left out. */
  errRaw?(text: string): void
  /** Read for the reader, the format and colour; none set when left out. */
  env?: Record<string, string | undefined>
  stdin?: { isTTY?: boolean }
  stdout?: { isTTY?: boolean }
  stderr?: { isTTY?: boolean }
}

export function processIo(): Io {
  return {
    out: (line) => process.stdout.write(`${line}\n`),
    err: (line) => process.stderr.write(`${line}\n`),
    errRaw: (text) => process.stderr.write(text),
    env: process.env,
    stdin: process.stdin,
    stdout: process.stdout,
    stderr: process.stderr,
  }
}

export interface Progress {
  update(done: number): void
  stop(): void
}

export interface Output {
  readonly detection: Detection
  readonly format: OutputFormat
  /** Reader `terminal`, format `text`, stdin a TTY. */
  readonly interactive: boolean
  /** The terminal for `cli/prompt.ts`; undefined when not interactive. */
  readonly prompts: PromptIO | undefined
  /** A line of the answer. */
  line(text: string): void
  /** A line only a person reads: a table, a checker's raw lines, a count a diagnostic already says. */
  detail(text: string): void
  diagnostic: (value: Diagnostic | Error) => void
  /** The command's typed result for `json` and `jsonl`; a second call replaces it. */
  result(value: unknown): void
  /** The words after the counts on the agent's verdict line, one sentence without a full stop. */
  summary(text: string): void
  next(command: string, reason: string): void
  /** The invocation as typed, without `--format`, with `args` put before any `--`. */
  rerun(args: string[]): string
  /** The command runs until it is stopped; refuses `json`. */
  stream(): void
  /** `unit` follows the total: `Prerendering 1,234 of 45,000 pages (2%)`. */
  progress(label: string, total: number, unit?: string): Progress
  /** `"inherit"` in `text` and `github`; `2`, the parent's stderr, in `agent`, `json` and `jsonl`. */
  readonly childStdout: "inherit" | 2
}

export interface CommandOutput extends Output {
  /** The command words (`module search`) and the root, once the arguments are read. */
  found(words: string, root: string): void
  /** Writes what the format writes at the end and returns the exit code. */
  end(code: number): number
  /** A thrown value as its diagnostic; returns its exit code. */
  fail(error: unknown): number
  /** The output is not this one's to write: a child process writes it, or it is a help text, the same in every format. */
  handOff(): void
  codes(): string[]
}

type Status = "ok" | "failed" | "action_required"

/** Characters of stdout an agent's report may take. */
export const AGENT_BUDGET = 8000
const LINE_MAX = 1000
/** GitHub keeps this many annotations of each level per step. */
const ANNOTATIONS = 10

const statusOf = (code: number): Status => (code === 0 ? "ok" : code === 2 ? "action_required" : "failed")
const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? "" : "s"}`
const cut = (text: string) => (text.length > LINE_MAX ? `${text.slice(0, LINE_MAX - 1)}…` : text)
const isWarnOrUp = (record: LogRecord) =>
  record.level === "warn" || record.level === "error" || record.level === "fatal"
const beforeDashes = (argv: string[]) => (argv.includes("--") ? argv.slice(0, argv.indexOf("--")) : argv)
/** zsh expands a word that starts with `=`, so it is quoted too. */
const shellWord = (word: string) =>
  /^[\w@%+:,./-][\w@%+=:,./-]*$/.test(word) ? word : `'${word.replaceAll("'", `'\\''`)}'`
const escapeData = (text: string) => text.replaceAll("%", "%25").replaceAll("\r", "%0D").replaceAll("\n", "%0A")
const escapeProperty = (text: string) => escapeData(text).replaceAll(":", "%3A").replaceAll(",", "%2C")

function locationOf(diagnostic: Diagnostic): string | undefined {
  if (diagnostic.file === undefined) return undefined
  if (diagnostic.line === undefined) return diagnostic.file
  return `${diagnostic.file}:${diagnostic.line}${diagnostic.column === undefined ? "" : `:${diagnostic.column}`}`
}

/** One line: a line break and the white space around it become `; `, or one space after a `:`; a full stop at the end. */
function sentence(text: string): string {
  const flat = text.trim().replace(/(:?)[ \t]*\r?\n\s*/g, (_, colon: string) => (colon ? ": " : "; "))
  return /[.!?]$/.test(flat) ? flat : `${flat}.`
}

function findingLines(diagnostic: Diagnostic): string[] {
  const parts: string[] = [diagnostic.severity]
  if (diagnostic.code !== undefined) parts.push(diagnostic.code)
  else if (diagnostic.source !== undefined) parts.push(`[${diagnostic.source}]`)
  const location = locationOf(diagnostic)
  if (location !== undefined) parts.push(location)
  parts.push(sentence(diagnostic.message))
  const head = parts.join(" ") + (diagnostic.fix === undefined ? "" : ` fix: ${diagnostic.fix}`)
  const frames =
    diagnostic.severity === "error" && diagnostic.stack
      ? diagnostic.stack
          .split("\n")
          .slice(1)
          .map((frame) => frame.trim())
          .filter(Boolean)
      : []
  return [head, ...frames].map(cut)
}

/** Within errors and within warnings, the first of each code in order of first appearance, then the rest in order. */
function byFirstOfCode(found: Diagnostic[]): Diagnostic[] {
  const seen = new Set<string>()
  const first: Diagnostic[] = []
  const rest: Diagnostic[] = []
  for (const diagnostic of found) {
    const key = diagnostic.code ?? ""
    if (seen.has(key)) rest.push(diagnostic)
    else {
      seen.add(key)
      first.push(diagnostic)
    }
  }
  return [...first, ...rest]
}

const noProgress: Progress = { update() {}, stop() {} }
const PROGRESS_DELAY_MS = 2000
const PROGRESS_EVERY_MS = 100
const grouped = (count: number) => count.toLocaleString("en-US")

/** The failure block of a coded error: `error: [<at>: ]<code> <text>`, then its row's fix and page. */
export function failureText(code: DiagnosticText["code"], text: string, at?: string): string {
  const fix = rowOf(code)?.fix
  return [
    `error: ${at === undefined ? "" : `${at}: `}${code} ${text}`,
    ...(fix === undefined ? [] : [`  fix: ${fix}`]),
    `  see: ${diagnosticURL(code)}`,
  ].join("\n")
}

export function createOutput(options: {
  argv: string[]
  command?: string
  io: Io
  detection: Detection
  format: OutputFormat
  prompts?: PromptIO
}): CommandOutput {
  const { argv, io, detection, format } = options
  const env = io.env ?? {}
  const debug = beforeDashes(argv).includes("--debug")
  const startedAt = performance.now()
  let words = options.command
  let rootDir = process.cwd()
  const diagnostics: Diagnostic[] = []
  const answer: string[] = []
  const lines: string[] = []
  const nexts: Array<{ command: string; reason: string }> = []
  let result: unknown = null
  let summaryText: string | undefined
  let streaming = false
  let started = false
  let ended: number | undefined
  let handedOff = false
  const annotated = { error: 0, warning: 0 }
  const skipped = { error: 0, warning: 0 }
  const streamed = { error: 0, warning: 0 }

  const schema = () => (words === undefined ? "hamur/1" : `hamur.${words.split(" ").join("-")}/1`)
  const record = (value: Record<string, unknown>) => {
    if (!started) {
      started = true
      io.out(JSON.stringify({ type: "start", schema: schema(), hamur: pkg.version, command: words ?? null }))
    }
    io.out(JSON.stringify(value))
  }

  function workspacePath(file: string): string {
    const absolute = isAbsolute(file) ? file : resolve(rootDir, file)
    const workspace = env.GITHUB_WORKSPACE ? resolve(env.GITHUB_WORKSPACE) : undefined
    const base =
      workspace !== undefined && (absolute === workspace || absolute.startsWith(workspace + sep))
        ? workspace
        : process.cwd()
    return relative(base, absolute).split(sep).join("/")
  }

  function annotate(diagnostic: Diagnostic): void {
    const level = diagnostic.severity
    if (annotated[level] >= ANNOTATIONS) {
      skipped[level]++
      return
    }
    annotated[level]++
    const properties: string[] = []
    if (diagnostic.code !== undefined)
      properties.push(
        `title=${escapeProperty(diagnostic.title === undefined ? diagnostic.code : `${diagnostic.code} ${diagnostic.title}`)}`,
      )
    if (diagnostic.file !== undefined) properties.push(`file=${escapeProperty(workspacePath(diagnostic.file))}`)
    if (diagnostic.line !== undefined) {
      properties.push(`line=${diagnostic.line}`)
      if (diagnostic.column !== undefined) properties.push(`col=${diagnostic.column}`)
    }
    const body = [
      diagnostic.message,
      ...(diagnostic.fix === undefined ? [] : [`fix: ${diagnostic.fix}`]),
      ...(diagnostic.docs === undefined ? [] : [diagnostic.docs]),
    ].join("\n")
    io.err(`::${level}${properties.length ? ` ${properties.join(",")}` : ""}::${escapeData(body)}`)
  }

  /** `fromUncodedRecord`: a log record without a code, which is never annotated. */
  function collect(diagnostic: Diagnostic, fromUncodedRecord = false): void {
    if (format === "jsonl" && streaming) {
      streamed[diagnostic.severity]++
      record({ type: "diagnostic", ...diagnostic })
      return
    }
    if (diagnostics.some((other) => sameDiagnostic(other, diagnostic))) return
    diagnostics.push(diagnostic)
    if (format === "github" && !fromUncodedRecord) annotate(diagnostic)
    else if (format === "jsonl") record({ type: "diagnostic", ...diagnostic })
  }

  function fromRecord(entry: LogRecord): void {
    const diagnostic = recordDiagnostic(entry, rootDir)
    collect(diagnostic, diagnostic.code === undefined)
  }

  const quiet: LogSinkFactory = () => ({ write() {} })
  const takesDefault = format === "agent" || format === "jsonl"
  const collector: LogSink | undefined =
    format === "github"
      ? {
          write(entry) {
            if (!isWarnOrUp(entry)) return
            const diagnostic = recordDiagnostic(entry, rootDir)
            if (diagnostic.code !== undefined) collect(diagnostic)
          },
        }
      : format === "text"
        ? undefined
        : {
            write(entry) {
              if (isWarnOrUp(entry)) fromRecord(entry)
              else if (format === "jsonl") record({ type: "log", ...toJsonObject(entry) })
            },
          }
  const removeCollector = collector ? addBuildLogSink(collector) : () => {}
  if (takesDefault) setBuildDefaultSink(quiet)
  const releaseLogs = () => {
    removeCollector()
    if (takesDefault) setBuildDefaultSink(undefined)
  }
  if (format === "json" || format === "jsonl") consoleToStderr()

  const signals = ["SIGINT", "SIGTERM"] as const
  const onSignal = (signal: string) => {
    if (ended !== undefined) return
    const code = signal === "SIGINT" ? 130 : 143
    summaryText = `interrupted by ${signal} after ${((performance.now() - startedAt) / 1000).toFixed(1)} s`
    finish(code)
    void drainAndExit(code)
  }
  const listening = format === "agent" || format === "json" || format === "jsonl"
  if (listening) for (const signal of signals) process.once(signal, onSignal)
  const stopListening = () => {
    for (const signal of signals) process.off(signal, onSignal)
  }

  function addNext(command: string, reason: string): void {
    nexts.push({ command, reason })
    if (format === "jsonl") record({ type: "next", command, reason })
    else if (format === "agent" && streaming) io.out(`next: ${command}   (${reason})`)
  }

  function rerun(args: string[]): string {
    const at = argv.indexOf("--")
    const given = at === -1 ? [...argv, ...args] : [...argv.slice(0, at), ...args, ...argv.slice(at)]
    return ["hamur", ...given.map(shellWord)].join(" ")
  }

  function agentReport(status: Status): string[] {
    const errors = diagnostics.filter((diagnostic) => diagnostic.severity === "error")
    const warnings = diagnostics.filter((diagnostic) => diagnostic.severity === "warning")
    const counts = [
      ...(errors.length ? [plural(errors.length, "error")] : []),
      ...(warnings.length ? [plural(warnings.length, "warning")] : []),
    ].join(", ")
    const verdict = cut(
      [
        `${words === undefined ? "hamur" : `hamur ${words}`}: ${status === "action_required" ? "action required" : status}.`,
        ...(counts ? [`${counts}.`] : status === "ok" ? ["no problems."] : []),
        ...(summaryText === undefined ? [] : [`${summaryText}.`]),
      ].join(" "),
    )
    type Unit = { kind: "error" | "warning" | "line"; lines: string[]; order: number }
    const nextUnits: Unit[] = nexts.map((next, order) => ({
      kind: "line",
      lines: [cut(`next: ${next.command}   (${next.reason})`)],
      order,
    }))
    const findingUnits = (found: Diagnostic[], kind: "error" | "warning"): Unit[] =>
      byFirstOfCode(found).map((diagnostic) => ({
        kind,
        lines: findingLines(diagnostic),
        order: found.indexOf(diagnostic),
      }))
    const errorUnits = findingUnits(errors, "error")
    const warningUnits = findingUnits(warnings, "warning")
    const answerUnits: Unit[] = answer.map((text, order) => ({ kind: "line", lines: [cut(text)], order }))
    const planned = [...nextUnits, ...errorUnits, ...warningUnits, ...answerUnits]
    const size = (unit: Unit) => unit.lines.reduce((total, text) => total + text.length + 1, 0)
    const hiddenLine = (hidden: Record<Unit["kind"], number>) =>
      cut(
        `hidden: ${[
          ...(hidden.error ? [plural(hidden.error, "error")] : []),
          ...(hidden.warning ? [plural(hidden.warning, "warning")] : []),
          ...(hidden.line ? [plural(hidden.line, "line")] : []),
        ].join(", ")}. rerun: ${rerun(["--format", "json"])}`,
      )
    let used = verdict.length + 1
    const kept = new Set<Unit>()
    if (used + planned.reduce((total, unit) => total + size(unit), 0) <= AGENT_BUDGET)
      for (const unit of planned) kept.add(unit)
    else {
      const all = { error: errorUnits.length, warning: warningUnits.length, line: nextUnits.length + answer.length }
      const reserve = hiddenLine(all).length + 1
      for (const unit of planned) {
        if (used + size(unit) + reserve > AGENT_BUDGET) break
        kept.add(unit)
        used += size(unit)
      }
    }
    const shown = (units: Unit[]) =>
      units
        .filter((unit) => kept.has(unit))
        .sort((a, b) => a.order - b.order)
        .flatMap((unit) => unit.lines)
    const hidden = { error: 0, warning: 0, line: 0 }
    for (const unit of planned) if (!kept.has(unit)) hidden[unit.kind]++
    return [
      verdict,
      ...shown(errorUnits),
      ...shown(warningUnits),
      ...shown(answerUnits),
      ...shown(nextUnits),
      ...(hidden.error + hidden.warning + hidden.line ? [hiddenLine(hidden)] : []),
    ]
  }

  function finish(code: number): void {
    ended = code
    stopListening()
    releaseLogs()
    if (handedOff) return
    diagnostics.splice(0, diagnostics.length, ...diagnostics.map(withRow))
    const status = statusOf(code)
    const errors = diagnostics.filter((diagnostic) => diagnostic.severity === "error").length
    const counts = {
      errors: errors + streamed.error,
      warnings: diagnostics.length - errors + streamed.warning,
    }
    if (format === "text" || format === "github") {
      for (const next of nexts) io.out(`next: ${next.command}   (${next.reason})`)
      const more = [
        ...(skipped.error ? [`${skipped.error} more error${skipped.error === 1 ? "" : "s"}`] : []),
        ...(skipped.warning ? [`${skipped.warning} more warning${skipped.warning === 1 ? "" : "s"}`] : []),
      ]
      if (more.length)
        io.err(
          `::notice title=Hamur::${more.join(" and ")} ${skipped.error + skipped.warning === 1 ? "is" : "are"} in this step's log`,
        )
    } else if (format === "agent") {
      if (!streaming) for (const text of agentReport(status)) io.out(text)
    } else if (format === "json") {
      io.out(
        JSON.stringify(
          {
            schema: schema(),
            hamur: pkg.version,
            command: words ?? null,
            status,
            exitCode: code,
            counts,
            diagnostics,
            result,
            ...(result === null || result === undefined ? { lines } : {}),
            next: nexts,
          },
          null,
          2,
        ),
      )
    } else record({ type: "end", status, exitCode: code, counts, result })
  }

  const write = (text: string, kept: boolean) => {
    if (format === "text" || format === "github") io.out(text)
    else if (format === "agent") {
      if (streaming) io.out(text)
      else if (kept) answer.push(text)
    } else if (format === "json") lines.push(text)
    else record({ type: "line", text })
  }

  const interactive = detection.reader === "terminal" && format === "text" && detection.tty.stdin

  return {
    detection,
    format,
    interactive,
    prompts: interactive ? options.prompts : undefined,
    childStdout: format === "text" || format === "github" ? "inherit" : 2,
    line: (text) => write(text, true),
    detail: (text) => write(text, false),
    diagnostic: (value) => collect(value instanceof Error ? toDiagnostic(value, rootDir) : value),
    result(value) {
      result = value
    },
    summary(text) {
      summaryText = text
    },
    next: addNext,
    rerun,
    stream() {
      if (format === "json") throw new CliError("HAMUR_E0239", diagnosticText("HAMUR_E0239", { command: words ?? "" }))
      streaming = true
      stopListening()
      if (format === "agent")
        setBuildDefaultSink(({ format: logFormat }) =>
          logFormat === false ? { write() {} } : createConsoleSink(logFormat),
        )
    },
    progress(label, total, unit) {
      const raw = io.errRaw
      if (raw === undefined || detection.reader !== "terminal" || format !== "text" || !io.stderr?.isTTY)
        return noProgress
      const began = performance.now()
      let wrote = 0
      let line = ""
      let drawn = false
      let stopped = false
      let busy = false
      const erase = () => {
        if (!drawn) return
        raw("\r\x1b[2K")
        drawn = false
      }
      const around = <T>(write: () => T): T => {
        if (busy || !drawn) return write()
        busy = true
        try {
          erase()
          return write()
        } finally {
          raw(line)
          drawn = true
          busy = false
        }
      }
      const restore: Array<() => void> = []
      const wrap = <K extends string>(target: Record<K, (...args: never[]) => unknown>, name: K) => {
        const original = target[name]
        target[name] = function (this: unknown, ...args: never[]) {
          return around(() => original.apply(this, args))
        } as (typeof target)[K]
        restore.push(() => void (target[name] = original))
      }
      for (const stream of [process.stdout, process.stderr]) wrap(stream as never, "write")
      for (const name of ["log", "info", "debug", "warn", "error"] as const) wrap(console as never, name)
      return {
        update(done) {
          const now = performance.now()
          if (stopped || now - began < PROGRESS_DELAY_MS || (wrote > 0 && now - wrote < PROGRESS_EVERY_MS)) return
          wrote = now
          const percent = total === 0 ? 100 : Math.floor((done / total) * 100)
          line = `${label} ${grouped(done)} of ${grouped(total)}${unit === undefined ? "" : ` ${unit}`} (${percent}%)`
          busy = true
          raw(`\r\x1b[2K${line}`)
          busy = false
          drawn = true
        },
        stop() {
          if (stopped) return
          stopped = true
          busy = true
          erase()
          busy = false
          for (const undo of restore.reverse()) undo()
        },
      }
    },
    handOff() {
      handedOff = true
      stopListening()
      releaseLogs()
      if (format !== "text" && format !== "github") consoleToStderr()
    },
    found(given, root) {
      words = given
      rootDir = resolve(root)
    },
    codes: () => diagnostics.flatMap((diagnostic) => diagnostic.code ?? []),
    end(code) {
      if (ended !== undefined) return ended
      finish(code)
      return code
    },
    fail(error) {
      const diagnostic = toDiagnostic(error, rootDir)
      if (debug && error instanceof Error && error.stack) diagnostic.stack = error.stack
      const usage = diagnostic.code !== undefined && rowOf(diagnostic.code)?.usage === true
      collect(diagnostic)
      if (format === "agent" && streaming) for (const text of findingLines(diagnostic)) io.out(text)
      if (usage && !nexts.length) {
        const name = diagnostic.code === "HAMUR_E0233" ? undefined : words?.split(" ")[0]
        if (name === undefined) addNext("hamur --help", "lists the commands")
        else addNext(`hamur ${name} --help`, "lists its flags")
      }
      if (format === "text" || format === "github") {
        const block =
          diagnostic.docs === undefined
            ? `error: ${error instanceof Error ? error.message : String(error)}`
            : failureText(diagnostic.code as DiagnosticText["code"], diagnostic.message, locationOf(diagnostic))
        io.err(useColor(io.stderr?.isTTY, env) ? `\x1b[31merror:\x1b[39m${block.slice("error:".length)}` : block)
        if (debug && error instanceof Error && error.stack) io.err(error.stack)
      }
      return usage ? 2 : 1
    },
  }
}
