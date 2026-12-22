import { setSystemTime } from "bun:test"
import { AsyncLocalStorage } from "node:async_hooks"
import { join } from "node:path"
import { gunzipSync } from "node:zlib"
import { createAppHandler, type AppHandlerOptions } from "../../packages/hamur/src/runtime/handler.ts"
import { composeEverything } from "../../packages/hamur/src/runtime/handler/facts.ts"
import type { RequestStore } from "../../packages/hamur/src/server/context.ts"
import type { HamurServer } from "../../packages/hamur/src/server/plugin.ts"
import { memoryDriver } from "../../packages/hamur/src/server/storage/drivers/memory.ts"
import { mountStorage, unmountStorage, type StorageDriver } from "../../packages/hamur/src/server/storage/index.ts"

export const RECORD_COMMAND =
  "WRITE_REQUEST_MATRIX=1 bun test tests/request-matrix.test.ts tests/request-targets.test.ts"
const FIXTURES = join(import.meta.dir, "../fixtures")
export const RECORDS = join(FIXTURES, "request-matrix")

/** The clock of every app starts here, 30 s into a minute, so a window that starts on the minute is half gone. */
const START = Date.parse("2026-01-01T00:00:30Z")
const MOUNTS = ["cache", "ratelimit", "data", "session"]

/** Writes one observable call into the record of the request being answered. */
export type Note = (call: string) => void

export interface Ask {
  /** A path of `http://localhost`, or a whole URL. */
  path: string
  method?: string
  headers?: Record<string, string>
  body?: string
  /** Seconds since the app started. */
  at?: number
  /** Sends the cookies the app's earlier answers set. */
  cookies?: true
  /** Sent together with the next ask, before either answer is read; their calls are recorded once, for both. */
  together?: true
  /** The client leaves this many milliseconds after sending; 0 is before the request arrives. */
  leaves?: number
  /** The body holds timings, sizes and uptimes, whose sample values are masked. */
  timings?: true
}

export interface MatrixApp {
  name: string
  options(note: Note): Partial<AppHandlerOptions>
  asks: Ask[]
  /** The names of its public files, where they are not `PUBLIC_FILES`. */
  files?: string[]
  /** Without it no hook, plugin or log sink watches, as in an app that has none. */
  watched?: false
  /** What the app sets outside its handler; the returned function takes it back. */
  start?(handler: ReturnType<typeof createAppHandler>, note: Note): unknown
  stop?(): unknown
}

/** What an answer is compared by, one fact a line, and the start of its body for a message. */
export interface Answer {
  lines: string[]
  body?: string
}

const MASKS: Array<[RegExp, string]> = [
  [/\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/g, "<uuid>"],
  [/\b00-[0-9a-f]{32}-[0-9a-f]{16}-0[0-9a-f]\b/g, "<traceparent>"],
  [/\bdur=\d+(?:\.\d+)?/g, "dur=<ms>"],
  [/\b\d+(?:\.\d+)?ms\b/g, "<ms>"],
  [/\b(localhost|127\.0\.0\.1):\d+/g, "$1:<port>"],
]
const DEFAULT_SECURITY = [
  ["x-content-type-options", "nosniff"],
  ["referrer-policy", "strict-origin-when-cross-origin"],
  ["x-frame-options", "SAMEORIGIN"],
] as const

export const masked = (text: string) => MASKS.reduce((given, [found, mask]) => given.replace(found, mask), text)

/** A storage key or a list of them, its hashes left out: they change with any part of the key. */
const keyOf = (argument: unknown): string =>
  Array.isArray(argument) ? `${argument.length} keys` : String(argument ?? "").replace(/[0-9a-f]{16,}/g, "<hash>")

const watchedDriver = (name: string, driver: StorageDriver, note: Note): StorageDriver =>
  new Proxy(driver, {
    get(target, key) {
      const value: unknown = Reflect.get(target, key, target)
      if (typeof value !== "function") return value
      return (...args: unknown[]) => {
        note(`${name}.${String(key)} ${keyOf(args[0])}`.trimEnd())
        return Reflect.apply(value, target, args)
      }
    },
  })

const watcher = (note: Note) => ({
  door: "watcher",
  server: {
    plugins: [
      ({ hooks }: HamurServer) => {
        hooks.hook("request", () => note("hook request"))
        hooks.hook("beforeResponse", (_event, response) => note(`hook beforeResponse ${response.status}`))
        hooks.hook("afterResponse", (_event, response) => note(`hook afterResponse ${response.status}`))
        hooks.hook("render:html", () => note("hook render:html"))
        hooks.hook("client:report", (report) => note(`hook client:report ${report.type}`))
        hooks.hook("function:error", (_error, { name }) => note(`hook function:error ${name}`))
        hooks.hook("error", (error, _event, { phase }) =>
          note(
            `hook error ${phase}: ${masked((error instanceof Error ? error.message : String(error)).split("\n", 1)[0]!)}`,
          ),
        )
      },
    ],
  },
})

export function title({ path, method = "GET", headers = {}, body, at, cookies, leaves }: Ask): string {
  const sent = [...Object.entries(headers), ...(cookies ? [["cookie", "<earlier>"]] : [])]
  return [
    `${method} ${path}`,
    ...(sent.length ? [`{${sent.map(([name, value]) => `${name}: ${value}`).join(", ")}}`] : []),
    ...(body === undefined ? [] : [body.length > 60 ? `body of ${body.length} characters` : `body ${body}`]),
    ...(at ? [`after ${at}s`] : []),
    ...(leaves === undefined ? [] : [`client gone after ${leaves}ms`]),
  ].join(" ")
}

function bodyLine(text: string): string {
  if (text === "") return "body: none"
  if (text.length <= 200 && !text.includes("\n")) return `body: ${text}`
  const hash = new Bun.CryptoHasher("sha256").update(text).digest("hex").slice(0, 16)
  return `body: ${Buffer.byteLength(text)} bytes, sha256 ${hash}`
}

/** The status, the headers and the body of an answer; `shown` hides what each run makes anew, such as a nonce. */
export function answerLines(
  status: string,
  headers: Array<[string, string]>,
  body: string,
  timings = false,
): Answer & { body: string } {
  const nonces = headers.flatMap(([name, value]) =>
    name.startsWith("content-security-policy") ? [...value.matchAll(/'nonce-([^']+)'/g)].map((match) => match[1]!) : [],
  )
  const shown = (text: string) => nonces.reduce((given, nonce) => given.replaceAll(nonce, "<nonce>"), masked(text))
  const secure = DEFAULT_SECURITY.every(([name, value]) =>
    headers.some(([given, sent]) => given === name && sent === value),
  )
  const lines = headers
    .filter(([name]) => name !== "date" && !(secure && DEFAULT_SECURITY.some(([given]) => given === name)))
    .map(([name, value]) =>
      name === "set-cookie"
        ? `${name}: ${value.replace(/^([^=;]+)=([^;]{40,})/, "$1=<sealed>")}`
        : `${name}: ${shown(value)}`,
    )
    .sort()
  const text = shown(body)
  return {
    lines: [
      status,
      ...(secure ? ["the default security headers"] : []),
      ...lines,
      bodyLine(
        timings ? text.replace(/^(\S*(?:seconds|bytes|duration|uptime)\S*(?:\{[^}]*\})?) \S+$/gm, "$1 <value>") : text,
      ),
    ],
    body: text,
  }
}

/** Until nothing the answer left behind is running: `waitUntil` promises, `after()` tasks and their timers. */
async function settled(pending: Promise<unknown>[]): Promise<void> {
  for (let idle = 0; idle < 3; idle++) {
    if (pending.length) {
      await Promise.allSettled(pending.splice(0))
      idle = 0
    }
    await new Promise((resolve) => setTimeout(resolve, 0))
  }
}

type Handler = ReturnType<typeof createAppHandler>

export interface AnswersOptions {
  /** No plan leaves out a step. */
  everything?: boolean
  /** The names of the table a build would have written of the app's public files. */
  listed?: string[]
  platformSteps?: AppHandlerOptions["platformSteps"]
  /** Sent with each request that does not name them itself. */
  headers?: Record<string, string>
  /** What the requests go to in place of the handler. */
  around?(handler: Handler): Pick<Handler, "fetch">
}

/** The app's answers by the title of each request, asked one after the other. A compressed body is read decoded, and its length left out: it holds what each run makes anew. */
export async function answersOf(
  app: MatrixApp,
  { everything = false, listed, platformSteps, headers: sent, around = (handler) => handler }: AnswersOptions = {},
): Promise<Map<string, Answer>> {
  let calls: string[] = []
  const note: Note = (call) => void calls.push(call)
  setSystemTime(new Date(START))
  for (const name of MOUNTS) mountStorage(name, watchedDriver(name, memoryDriver(), note))
  const { serverRoot = [], ...options } = app.options(note)
  composeEverything(everything)
  try {
    const handler = createAppHandler({
      routes: [],
      adapter: { render: async () => ({ body: "" }) },
      rootId: "app",
      buildId: "build",
      runtime: { name: "test" },
      asyncContext: () => new AsyncLocalStorage<RequestStore>(),
      writeLine: () => {},
      ...(app.watched === false
        ? {}
        : {
            logSink: {
              factory: () => ({
                write: ({ level, msg }) => note(`log ${level} ${masked(msg.split("\n", 1)[0]!)}`),
              }),
              src: "the matrix",
            },
          }),
      ...options,
      ...(listed && options.files
        ? { files: { ...options.files, table: Object.fromEntries(listed.map((name) => [name, {}])) } }
        : {}),
      ...(platformSteps ? { platformSteps } : {}),
      serverRoot: [...(app.watched === false ? [] : [watcher(note) as (typeof serverRoot)[number]]), ...serverRoot],
    })
    await app.start?.(handler, note)
    const { fetch } = around(handler)
    const jar = new Map<string, string>()
    const answers = new Map<string, Answer>()
    for (let index = 0; index < app.asks.length; index++) {
      const group = [app.asks[index]!]
      while (group.at(-1)!.together && index + 1 < app.asks.length) group.push(app.asks[++index]!)
      setSystemTime(new Date(START + (group[0]!.at ?? 0) * 1000))
      const pending: Promise<unknown>[] = []
      calls = []
      let before: string[] = []
      let open = group.length
      // In the tick the last answer arrives: a later cut counts work after the answer as work before it.
      const answered = () => {
        if (--open > 0) return
        before = calls
        calls = []
      }
      const outcomes = await Promise.allSettled(
        group.map(async (ask) => {
          const { path, method = "GET", headers, body, leaves } = ask
          const gone = leaves === undefined ? undefined : new AbortController()
          if (gone && leaves === 0) gone.abort()
          else if (gone) setTimeout(() => gone.abort(), leaves)
          const request = new Request(/^https?:/.test(path) ? path : `http://localhost${path}`, {
            method,
            headers: {
              ...sent,
              ...headers,
              ...(ask.cookies ? { cookie: [...jar].map(([name, value]) => `${name}=${value}`).join("; ") } : {}),
            },
            ...(body === undefined ? {} : { body }),
            ...(gone ? { signal: gone.signal } : {}),
          })
          try {
            return await fetch(request, {
              address: "203.0.113.7",
              waitUntil(promise: Promise<unknown>) {
                note("waitUntil")
                pending.push(promise)
              },
            })
          } finally {
            answered()
          }
        }),
      )
      const read = await Promise.all(
        outcomes.map(async (outcome) => {
          if (outcome.status === "rejected") return { error: outcome.reason as unknown }
          const response = outcome.value
          const cookies = response.headers.getSetCookie()
          for (const cookie of cookies) {
            const [pair] = cookie.split(";", 1)
            jar.set(pair!.slice(0, pair!.indexOf("=")), pair!.slice(pair!.indexOf("=") + 1))
          }
          try {
            const gzip = response.headers.get("content-encoding") === "gzip"
            const bytes = new Uint8Array(await response.arrayBuffer())
            return { response, cookies, gzip, text: new TextDecoder().decode(gzip ? gunzipSync(bytes) : bytes) }
          } catch (error) {
            return { error }
          }
        }),
      )
      await settled(pending)
      group.forEach((ask, at) => {
        const done = read[at]!
        let answer: Answer
        if ("error" in done) answer = { lines: [`fetch rejected: ${masked(String(done.error))}`] }
        else {
          const { response, cookies, gzip, text } = done
          answer = answerLines(
            `${response.status}${response.statusText ? ` ${response.statusText}` : ""}`,
            [
              ...[...response.headers].filter(
                ([name]) => name !== "set-cookie" && !(gzip && name === "content-length"),
              ),
              ...cookies.map((cookie): [string, string] => ["set-cookie", cookie]),
            ],
            text,
            ask.timings,
          )
          if (before.length) answer.lines.push(`calls: ${before.join(" > ")}`)
          if (calls.length) answer.lines.push(`after: ${calls.join(" > ")}`)
        }
        const asked = title(ask)
        let name = asked
        for (let again = 2; answers.has(name); again++) name = `${asked} (${again})`
        answers.set(name, answer)
      })
    }
    return answers
  } finally {
    composeEverything(false)
    await app.stop?.()
    for (const name of MOUNTS) await unmountStorage(name)
    setSystemTime()
  }
}

/** One paragraph per distinct answer, under every request that got it. */
export function writeRecord(answers: Map<string, Answer>): string {
  const titles = new Map<string, string[]>()
  for (const [name, { lines }] of answers) {
    const answer = lines.map((line) => `    ${line}`).join("\n")
    titles.set(answer, [...(titles.get(answer) ?? []), name])
  }
  return [
    `Written by ${RECORD_COMMAND}`,
    ...[...titles].map(([answer, names]) => `${names.join("\n")}\n${answer}`),
    "",
  ].join("\n\n")
}

export function readRecord(text: string): Map<string, string[]> {
  const answers = new Map<string, string[]>()
  for (const paragraph of text.trimEnd().split("\n\n").slice(1)) {
    const lines = paragraph.split("\n")
    const answer = lines.filter((line) => line.startsWith("    ")).map((line) => line.slice(4))
    for (const name of lines) if (!name.startsWith("    ")) answers.set(name, answer)
  }
  return answers
}

const MOST_SHOWN = 20

/** The requests whose answer is not the recorded one, `-` recorded and `+` now; empty when there is none. */
export function differences(record: Map<string, string[]>, answers: Map<string, Answer>): string {
  const found: string[] = []
  for (const name of [...new Set([...record.keys(), ...answers.keys()])].sort()) {
    const then = record.get(name)
    const now = answers.get(name)
    if (!now) found.push(`${name}\n  is recorded and no longer asked`)
    else if (!then) found.push(`${name}\n  is asked and not recorded`)
    else {
      if (then.length === now.lines.length && then.every((line, at) => line === now.lines[at])) continue
      const left = [...now.lines]
      const gone = then.filter((line) => {
        const at = left.indexOf(line)
        if (at === -1) return true
        left.splice(at, 1)
        return false
      })
      const added = left
      if (!gone.length && !added.length) {
        found.push(
          [name, "  the same lines in another order, now:", ...now.lines.map((line) => `    ${line}`)].join("\n"),
        )
        continue
      }
      const hashed = added.some((line) => /^body: \d+ bytes/.test(line))
      found.push(
        [
          name,
          ...gone.map((line) => `  - ${line}`),
          ...added.map((line) => `  + ${line}`),
          ...(hashed && now.body ? [`  the body now starts with ${JSON.stringify(now.body.slice(0, 600))}`] : []),
        ].join("\n"),
      )
    }
  }
  if (!found.length) return ""
  const more = found.length - MOST_SHOWN
  return [
    `${found.length} of ${answers.size} answers are not the recorded ones`,
    ...found.slice(0, MOST_SHOWN),
    ...(more > 0 ? [`and ${more} more`] : []),
  ].join("\n\n")
}

/** Compares `answers` with the record `<folder of tests/fixtures>/<name>`; only a run with `WRITE_REQUEST_MATRIX=1` writes it. */
export async function checkRecord(name: string, answers: Map<string, Answer>): Promise<void> {
  const file = join(FIXTURES, `${name}.txt`)
  if (process.env.WRITE_REQUEST_MATRIX === "1") return void (await Bun.write(file, writeRecord(answers)))
  const again = `Record again when the change is meant: ${RECORD_COMMAND}`
  const record = Bun.file(file)
  if (!(await record.exists())) throw new Error(`tests/fixtures/${name}.txt does not exist. ${again}`)
  const difference = differences(readRecord(await record.text()), answers)
  if (difference) throw new Error(`tests/fixtures/${name}.txt: ${difference}\n\n${again}`)
}
