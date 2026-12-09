import { beforeAll, describe, test } from "bun:test"
import { cp, mkdir, mkdtemp, rename, rm } from "node:fs/promises"
import { existsSync, readdirSync, readFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { basename, join } from "node:path"
import { pathToFileURL } from "node:url"
import { linkPackages } from "../utils/app.ts"
import { startOnFreePort } from "../utils/ports.ts"
import { recordNetworkChange, withNetworkRetry } from "./retry.ts"
import { CDPSession, launchChrome, type Chrome } from "../../packages/hamur/src/test/browser/cdp.ts"
import { findChrome } from "../../packages/hamur/src/test/browser/find.ts"

process.env.HAMUR_KEY ??= Buffer.from(new Uint8Array(32).fill(9)).toString("base64url")

const REPO = join(import.meta.dir, "../..")
const FIXTURES = join(REPO, "tests/fixtures")
const PLAYGROUNDS = join(REPO, "apps/playground")
const CLI = join(REPO, "packages/hamur/bin/hamur.ts")

/** The id `hamur` gives the handler a door exports under `name`. */
export const doorId = (name: string) =>
  new Bun.CryptoHasher("sha256").update(`#server#${name}`).digest("hex").slice(0, 16)

export const WAIT = 10_000
export const TEST_TIMEOUT = 60_000
export const SERVER_TIMEOUT = 120_000
const RUN_DIR = join("/tmp/hamur-browser", new Date().toISOString().replace(/[:.]/g, "-"))

/** Conformance fixtures the browser suite does not drive yet: qwik's resumed pages run in its own qwik-*.test.ts files. */
const NOT_IN_BROWSER = new Set(["qwik"])

export const LIBRARIES = readdirSync(FIXTURES)
  .filter((name) => name.startsWith("conformance-"))
  .map((name) => name.slice("conformance-".length))
  .filter((library) => !NOT_IN_BROWSER.has(library))
  .sort()

/** The libraries `@hamur/<name>` has an entry for (`./<library>` in its exports). */
export const entryLibraries = (name: string): string[] => {
  const { exports } = JSON.parse(readFileSync(join(REPO, "packages", name, "package.json"), "utf8")) as {
    exports: Record<string, unknown>
  }
  return LIBRARIES.filter((library) => `./${library}` in exports)
}

/** Libraries whose app root keeps client state (the html root has none: its count stays `0`). */
export const STATEFUL = LIBRARIES.filter((library) => library !== "html")

export const pageFile = (library: string, name: string) =>
  readdirSync(join(FIXTURES, `conformance-${library}`, "app/pages")).find((file) => file.startsWith(`${name}.`))
export const pageIncludes = (library: string, name: string, text: string) => {
  const file = pageFile(library, name)
  return (
    file !== undefined &&
    readFileSync(join(FIXTURES, `conformance-${library}`, "app/pages", file), "utf8").includes(text)
  )
}
export const appFile = (library: string) =>
  readdirSync(join(FIXTURES, `conformance-${library}`, "app")).find((file) => file.startsWith("app."))!

let enabled = false
const CHROME = findChrome()
let warned = false

/** Called by `setup.ts`, the preload of `bun run test:browser`, which also stops what the suite started. */
export function enableRunner(): void {
  enabled = true
}

/** Whether `bun run test:browser` (or the browser CI job) loaded this file. */
export function runnerEnabled(): boolean {
  return enabled
}

/** `describe`, skipped with a message when Chrome is missing or the suite runs outside `bun run test:browser`. */
export function browserDescribe(name: string, body: () => void): void {
  const reason = !enabled
    ? "run `bun run test:browser`"
    : !CHROME
      ? "no Chrome found: set CHROME_PATH or install google-chrome/chromium"
      : undefined
  if (reason && enabled && !warned) {
    warned = true
    console.warn(`browser conformance skipped: ${reason}`)
  }
  ;(reason ? describe.skip : describe)(reason ? `${name} (skipped: ${reason})` : name, body)
}

interface Started {
  origin: string
  root: string
  output(): string
  stop(): Promise<void>
  /** Stops the server and starts it again on the same port and copy; a generated fixture has no server and throws. */
  restart(): Promise<void>
}

const running = new Set<Started>()

async function copyFixture(
  library: string,
  label: string,
  source = join(FIXTURES, `conformance-${library}`),
): Promise<string> {
  const root = await mkdtemp(join(tmpdir(), `hamur-browser-${label}-${library}-`))
  await cp(source, root, {
    recursive: true,
    filter: (source) => !/(^|\/)(node_modules|\.output|\.hamur)$|\.test\.ts$/.test(source),
  })
  await linkPackages(root)
  return root
}

const drains = new WeakMap<() => string, Promise<unknown>>()

function collect(child: Bun.Subprocess<"ignore", "pipe", "pipe">): () => string {
  let text = ""
  const decoder = new TextDecoder()
  const read = [child.stdout, child.stderr].map(async (stream) => {
    for await (const chunk of stream) text += decoder.decode(chunk)
  })
  const output = () => text
  drains.set(output, Promise.all(read))
  return output
}

/** How a process that did not answer stands, with everything it wrote, also when it ended and its output has not all been read yet. */
async function outcome(child: Bun.Subprocess<"ignore", "pipe", "pipe">, output: () => string): Promise<string> {
  if (child.exitCode === null && child.signalCode === null) return `it is still running:\n${output()}`
  await child.exited
  await drains.get(output)
  return `it ended with exit code ${child.exitCode}${child.signalCode ? ` and signal ${child.signalCode}` : ""}:\n${output()}`
}

async function startCli(root: string, command: "dev" | "preview"): Promise<Started> {
  try {
    return await startOnFreePort((port) => startCliOn(port, root, command))
  } catch (error) {
    await rm(root, { recursive: true, force: true })
    throw error
  }
}

async function startCliOn(port: number, root: string, command: "dev" | "preview"): Promise<Started> {
  const spawn = () =>
    Bun.spawn([process.execPath, CLI, command, root, "--port", String(port), "--host", "127.0.0.1"], {
      cwd: root,
      env: { ...process.env, NODE_ENV: command === "dev" ? "development" : "production" },
      stdin: "ignore",
      stdout: "pipe",
      stderr: "pipe",
    })
  let child = spawn()
  let output = collect(child)
  const origin = `http://127.0.0.1:${port}`
  const kill = async () => {
    child.kill("SIGTERM")
    const exited = await Promise.race([child.exited.then(() => true), Bun.sleep(5_000).then(() => false)])
    if (!exited) child.kill("SIGKILL")
    await child.exited
  }
  const halt = async () => {
    running.delete(started)
    await kill()
  }
  const answers = async () => {
    const end = Date.now() + SERVER_TIMEOUT
    while (Date.now() < end) {
      if (child.exitCode !== null) return false
      if (
        output().includes("Local:") &&
        (await fetch(origin).then(
          () => true,
          () => false,
        ))
      )
        return true
      await Bun.sleep(100)
    }
    return false
  }
  const started: Started = {
    origin,
    root,
    output: () => output(),
    stop: async () => {
      await halt()
      await rm(root, { recursive: true, force: true })
    },
    restart: async () => {
      await kill()
      child = spawn()
      output = collect(child)
      if (await answers()) return
      throw new Error(`hamur ${command} ${root} did not answer again on ${origin}; ${await outcome(child, output)}`)
    },
  }
  running.add(started)
  if (await answers()) return started
  const result = await outcome(child, output)
  await halt()
  throw new Error(`hamur ${command} ${root} did not answer on ${origin}; ${result}`)
}

/** `hamur build` or `hamur generate` of the copy at `root`; removes it and throws with the output when the command fails. */
async function buildCopy(root: string, command: "build" | "generate", name: string): Promise<() => string> {
  const child = Bun.spawn([process.execPath, CLI, command, root], {
    cwd: root,
    env: { ...process.env, NODE_ENV: "production" },
    stdin: "ignore",
    stdout: "pipe",
    stderr: "pipe",
  })
  const output = collect(child)
  const code = await Promise.race([child.exited, Bun.sleep(SERVER_TIMEOUT).then(() => "timeout" as const)])
  if (code !== 0) {
    child.kill("SIGKILL")
    await rm(root, { recursive: true, force: true })
    throw new Error(
      `hamur ${command} ${name} ${code === "timeout" ? "timed out" : `exited with ${code}`}:\n${output()}`,
    )
  }
  return output
}

async function buildAndPreview(
  library: string,
  label: string,
  prepare?: (root: string) => Promise<void>,
  command: "build" | "generate" = "build",
  source?: string,
): Promise<Started> {
  const root = await copyFixture(library, label, source)
  await prepare?.(root)
  await buildCopy(root, command, source ? basename(source) : `conformance-${library}`)
  return startCli(root, "preview")
}

/** `hamur generate` of a temp copy of `tests/fixtures/<name>` that `prepare(root)` may change first; no server runs, `origin` is the `file://` URL of `.output/public/`. */
export async function generateFixture(
  name: string,
  label: string,
  prepare?: (root: string) => Promise<void>,
): Promise<Started> {
  const root = await copyFixture(name, label, join(FIXTURES, name))
  await prepare?.(root)
  const output = await buildCopy(root, "generate", name)
  const started: Started = {
    origin: pathToFileURL(join(root, ".output/public/")).href,
    root,
    output,
    stop: async () => {
      running.delete(started)
      await rm(root, { recursive: true, force: true })
    },
    restart: () => Promise.reject(new Error(`a generated fixture runs no server: ${name}`)),
  }
  running.add(started)
  return started
}

/** A directory the workers of one `bun test --parallel` run share, so that only one of them builds a fixture that all use. */
const SHARED_BUILDS = process.env.HAMUR_BROWSER_BUILDS

const copyBuild = (from: string, to: string) => cp(from, to, { recursive: true, verbatimSymlinks: true })

/** A temp copy of `conformance-<library>` with its `hamur build`. */
async function builtFixture(library: string): Promise<string> {
  const build = async () => {
    const root = await copyFixture(library, "preview")
    await buildCopy(root, "build", `conformance-${library}`)
    return root
  }
  if (!SHARED_BUILDS) return build()
  const shared = join(SHARED_BUILDS, library)
  const lock = `${shared}.lock`
  await mkdir(SHARED_BUILDS, { recursive: true })
  while (!existsSync(shared)) {
    try {
      await mkdir(lock)
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error
      await Bun.sleep(100)
      continue
    }
    try {
      const root = await build()
      await copyBuild(root, `${shared}.part`)
      await rename(`${shared}.part`, shared)
      return root
    } catch (error) {
      await rm(lock, { recursive: true, force: true })
      throw error
    }
  }
  const root = await mkdtemp(join(tmpdir(), `hamur-browser-preview-${library}-`))
  await copyBuild(shared, root)
  return root
}

const previews = new Map<string, Promise<Started>>()

/** `hamur build` then `hamur preview` of a temp copy of `conformance-<library>`, once per worker and shared by its files. */
export function preview(library: string): Promise<Started> {
  let started = previews.get(library)
  if (!started) previews.set(library, (started = builtFixture(library).then((root) => startCli(root, "preview"))))
  return started
}

/** `hamur build` then `hamur preview` of a temp copy of `conformance-<library>` that `prepare` changes first; not shared. */
export function previewChanged(
  library: string,
  label: string,
  prepare: (root: string) => Promise<void>,
): Promise<Started> {
  return buildAndPreview(library, label, prepare)
}

/** `hamur build` then `hamur preview` of a temp copy of `tests/fixtures/<name>` that `prepare` may change first; not shared. */
export function previewFixture(
  name: string,
  label: string,
  prepare?: (root: string) => Promise<void>,
): Promise<Started> {
  return buildAndPreview(name, label, prepare, "build", join(FIXTURES, name))
}

/** `hamur build` again over the copy a preview serves, then starts the preview again so it serves that second build. */
export async function rebuild(started: Started, name: string): Promise<void> {
  await buildCopy(started.root, "build", name)
  await started.restart()
}

/** `hamur generate` then `hamur preview` of a temp copy of `conformance-<library>` that `prepare` changes first; not shared. */
export function generateAndPreview(
  library: string,
  label: string,
  prepare?: (root: string) => Promise<void>,
): Promise<Started> {
  return buildAndPreview(library, label, prepare, "generate")
}

/** One `describe` per fixture against its preview; every preview is built in parallel before the first one runs. */
export function eachPreview(
  body: (library: string, target: Target) => void,
  libraries: readonly string[] = LIBRARIES,
): void {
  beforeAll(() => Promise.all(libraries.map(preview)), SERVER_TIMEOUT)
  for (const library of libraries) {
    describe(`conformance-${library} · preview`, () => {
      let server: Started | undefined
      beforeAll(async () => void (server = await preview(library)))
      body(library, { label: `${library}-preview`, origin: () => server!.origin, output: () => server?.output() ?? "" })
    })
  }
}

/** `hamur dev` of a fresh temp copy of `conformance-<library>` that `prepare` changes first; the copy is the one to edit. */
export async function dev(library: string, prepare?: (root: string) => Promise<void>): Promise<Started> {
  const root = await copyFixture(library, "dev")
  await prepare?.(root)
  return startCli(root, "dev")
}

/** `hamur dev` of a fresh temp copy of `tests/fixtures/<name>` that `prepare` may change first. */
export async function devFixture(
  name: string,
  label: string,
  prepare?: (root: string) => Promise<void>,
): Promise<Started> {
  const root = await copyFixture(name, label, join(FIXTURES, name))
  await prepare?.(root)
  return startCli(root, "dev")
}

/** `hamur dev` of a fresh temp copy of `apps/playground/<library>`. */
export async function devPlayground(library: string, prepare?: (root: string) => Promise<void>): Promise<Started> {
  const root = await copyFixture(library, "playground", join(PLAYGROUNDS, library))
  await prepare?.(root)
  return startCli(root, "dev")
}

let chrome: Promise<Chrome> | undefined

/** Stops Chrome and every server; the preload's `afterAll`. */
export async function stopAll(): Promise<void> {
  await Promise.all([...running].map((started) => started.stop()))
  previews.clear()
  if (chrome) await (await chrome.catch(() => undefined))?.close()
  chrome = undefined
}

export interface ConsoleEntry {
  level: string
  text: string
  url?: string
}

const describeArg = (arg: { value?: unknown; description?: string; type: string }) =>
  arg.value !== undefined
    ? typeof arg.value === "string"
      ? arg.value
      : JSON.stringify(arg.value)
    : (arg.description ?? arg.type)

export class Page {
  readonly console: ConsoleEntry[] = []
  readonly documents: string[] = []
  /** Every URL the page requested, in order. */
  readonly requests: string[] = []
  /** Every `/_bun/client/*.js` URL the page requested, in order. */
  readonly clientScripts: string[] = []
  /** The id of the element the app renders into (config `app.rootId`). */
  rootId = "__hamur"
  private loads = 0
  private listeners: Array<() => void>

  constructor(
    readonly session: CDPSession,
    readonly origin: string,
    private contextId: string,
  ) {
    this.listeners = [
      session.on("Runtime.consoleAPICalled", (params) =>
        this.console.push({ level: params.type, text: params.args.map(describeArg).join(" ") }),
      ),
      session.on("Runtime.exceptionThrown", (params) => {
        const details = params.exceptionDetails
        this.console.push({
          level: "exception",
          text: details.exception?.description ?? details.text,
          url: details.url,
        })
      }),
      session.on("Log.entryAdded", ({ entry }) => {
        if (entry.url?.endsWith("/favicon.ico")) return
        // Chrome logs this when a host interface changes (docker veth churn on a shared CI box); a failed chunk is retried.
        if (entry.text.includes("net::ERR_NETWORK_CHANGED")) return recordNetworkChange()
        this.console.push({ level: entry.level, text: entry.text, url: entry.url })
      }),
      session.on("Network.requestWillBeSent", (params) => {
        this.requests.push(params.request.url)
        if (params.type === "Document") this.documents.push(params.request.url)
        if (/\/_bun\/client\/[^?#]*\.js(?:[?#]|$)/.test(params.request.url)) this.clientScripts.push(params.request.url)
      }),
      session.on("Network.loadingFailed", (params) => {
        if (String(params.errorText).includes("ERR_NETWORK_CHANGED")) recordNetworkChange()
      }),
      session.on("Page.loadEventFired", () => void this.loads++),
    ]
  }

  /** Errors, warnings and uncaught exceptions recorded so far, less the ones `allow` matches. */
  problems(allow: (entry: ConsoleEntry) => boolean = () => false): string[] {
    return this.console
      .filter((entry) => ["error", "warning", "assert", "exception"].includes(entry.level) && !allow(entry))
      .map((entry) => `[${entry.level}] ${entry.text}`)
  }

  async evaluate<T = unknown>(expression: string): Promise<T> {
    const result = await this.session.send("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true })
    if (result.exceptionDetails)
      throw new Error(
        `${expression}: ${result.exceptionDetails.exception?.description ?? result.exceptionDetails.text}`,
      )
    return result.result.value as T
  }

  async waitFor<T>(read: () => Promise<T>, done: (value: T) => boolean, what: string, timeout = WAIT): Promise<T> {
    const end = Date.now() + timeout
    let last: T | undefined
    let error: unknown
    while (Date.now() < end) {
      try {
        last = await read()
        error = undefined
        if (done(last)) return last
      } catch (caught) {
        error = caught
      }
      await Bun.sleep(50)
    }
    throw new Error(
      `Timed out after ${timeout} ms waiting for ${what}; last value ${JSON.stringify(last)}${error ? `, last error ${String(error)}` : ""}`,
    )
  }

  /** `innerText` of the app root, lines trimmed. */
  text(): Promise<string> {
    return this.evaluate<string>(
      `(document.getElementById(${JSON.stringify(this.rootId)})?.innerText ?? "").split("\\n").map((line) => line.trim()).filter(Boolean).join("\\n")`,
    )
  }

  waitForText(text: string, timeout = WAIT): Promise<string> {
    return this.waitFor(
      () => this.text(),
      (value) => value.split("\n").includes(text),
      `the line "${text}" in #${this.rootId}`,
      timeout,
    )
  }

  /** Waits until the app root has every line of `present` and none of `absent`. */
  waitForLines(present: string[], absent: string[] = [], timeout = WAIT): Promise<string> {
    return this.waitFor(
      () => this.text(),
      (value) => {
        const lines = value.split("\n")
        return present.every((line) => lines.includes(line)) && !absent.some((line) => lines.includes(line))
      },
      `the lines ${JSON.stringify(present)}${absent.length ? ` without ${JSON.stringify(absent)}` : ""} in #${this.rootId}`,
      timeout,
    )
  }

  waitForNoText(text: string, timeout = WAIT): Promise<string> {
    return this.waitFor(
      () => this.text(),
      (value) => !value.split("\n").includes(text),
      `no line "${text}" in #${this.rootId}`,
      timeout,
    )
  }

  path = () => this.evaluate<string>("location.pathname")
  title = () => this.evaluate<string>("document.title")
  scrollY = () => this.evaluate<number>("scrollY")
  heading = () =>
    this.evaluate<string>(
      `[...document.querySelectorAll(${JSON.stringify(`#${this.rootId} h1`)})].map((node) => node.textContent.trim()).join(" | ")`,
    )

  /** Waits until the app root shows exactly one `h1` reading `text` and the URL path is `path`. */
  waitForPage(text: string, path: string, timeout = WAIT): Promise<unknown> {
    return this.waitFor(
      async () => [await this.heading(), await this.path()],
      ([heading, at]) => heading === text && at === path,
      `the page "${text}" at ${path}`,
      timeout,
    )
  }

  /** Waits until `document.title` is the `<title>` the server renders for `path`. */
  async waitForServerTitle(path: string, timeout = WAIT): Promise<void> {
    const expected = await this.serverTitle(path)
    await this.waitFor(
      () => this.title(),
      (title) => title === expected,
      `the title "${expected}" of ${path}`,
      timeout,
    )
  }

  /** The `<title>` the server renders for `path`: what the client must show after navigating there. */
  async serverTitle(path: string): Promise<string> {
    const html = await (await fetch(new URL(path, this.origin))).text()
    const title = html.match(/<title>([^<]*)<\/title>/)?.[1]
    if (title === undefined) throw new Error(`No <title> in the server HTML of ${path}`)
    return title
      .replace(/&amp;/g, "&")
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'")
  }

  /** Waits until the load event, then until the navigator stamped `history.state` (it does so right before hydrating), then two frames; a reload in between starts over. */
  async settle(): Promise<void> {
    await this.waitFor(
      async () => {
        if (!(await this.evaluate<boolean>(`document.readyState === "complete" && Boolean(history.state?.hamurKey)`)))
          return false
        await this.evaluate(
          `new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(resolve, 50))))`,
        )
        return true
      },
      Boolean,
      "the client to start",
    )
  }

  async goto(path: string): Promise<void> {
    const loads = this.loads
    const result = await this.session.send("Page.navigate", { url: new URL(path, this.origin).href })
    if (result.errorText) throw new Error(`Page.navigate ${path}: ${result.errorText}`)
    await this.waitFor(
      async () => this.loads,
      (count) => count > loads,
      `the load event of ${path}`,
    )
    await this.settle()
  }

  /** Loads a script-free page, which never starts a client, so there is nothing to settle on. */
  async gotoScriptFree(path: string): Promise<void> {
    const loads = this.loads
    const result = await this.session.send("Page.navigate", { url: new URL(path, this.origin).href })
    if (result.errorText) throw new Error(`Page.navigate ${path}: ${result.errorText}`)
    await this.waitFor(
      async () => this.loads,
      (count) => count > loads,
      `the load event of ${path}`,
    )
    await Bun.sleep(300)
  }

  /** Clicks the centre of the first `a`/`button` whose trimmed text is `text`, with real mouse events. */
  async click(text: string): Promise<void> {
    const box = await this.waitFor(
      () =>
        this.evaluate<{ x: number; y: number } | null>(`(() => {
        const element = [...document.querySelectorAll("a, button")].find((node) => node.textContent.trim() === ${JSON.stringify(text)});
        if (!element) return null;
        let rect = element.getBoundingClientRect();
        if (rect.top < 0 || rect.bottom > innerHeight) { element.scrollIntoView({ block: "center" }); rect = element.getBoundingClientRect(); }
        return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
      })()`),
      (value) => value !== null,
      `a link or button reading "${text}"`,
    )
    const { x, y } = box!
    await this.session.send("Input.dispatchMouseEvent", { type: "mouseMoved", x, y })
    await this.session.send("Input.dispatchMouseEvent", {
      type: "mousePressed",
      x,
      y,
      button: "left",
      buttons: 1,
      clickCount: 1,
    })
    await this.session.send("Input.dispatchMouseEvent", {
      type: "mouseReleased",
      x,
      y,
      button: "left",
      buttons: 0,
      clickCount: 1,
    })
  }

  private async historyStep(delta: number): Promise<void> {
    const { currentIndex, entries } = await this.session.send("Page.getNavigationHistory")
    const entry = entries[currentIndex + delta]
    if (!entry) throw new Error(`No history entry at ${delta} from ${currentIndex}`)
    await this.session.send("Page.navigateToHistoryEntry", { entryId: entry.id })
  }

  back = () => this.historyStep(-1)
  forward = () => this.historyStep(1)

  /** Fails the first `times` requests whose URL path is `path` (every one by default) with `net::ERR_CONNECTION_RESET` through CDP `Fetch` (it has no reason for `net::ERR_NETWORK_CHANGED`); call it before `goto`. */
  async failRequests(path: string, times = Infinity): Promise<{ failed(): number }> {
    let failed = 0
    this.listeners.push(
      this.session.on("Fetch.requestPaused", (params) => {
        const hit = new URL(params.request.url).pathname === path && failed < times
        if (hit) failed++
        const command = hit
          ? this.session.send("Fetch.failRequest", { requestId: params.requestId, errorReason: "ConnectionReset" })
          : this.session.send("Fetch.continueRequest", { requestId: params.requestId })
        command.catch(() => {})
      }),
    )
    await this.session.send("Fetch.enable", { patterns: [{ urlPattern: `*${path}*` }] })
    return { failed: () => failed }
  }

  async viewport(width: number, height: number): Promise<void> {
    await this.session.send("Emulation.setDeviceMetricsOverride", {
      width,
      height,
      deviceScaleFactor: 1,
      mobile: false,
    })
  }

  async screenshot(name: string): Promise<string> {
    await mkdir(RUN_DIR, { recursive: true })
    const file = join(RUN_DIR, `${name.replace(/[^\w.-]+/g, "_").slice(0, 120)}.webp`)
    const { data } = await this.session.send("Page.captureScreenshot", { format: "webp" })
    await Bun.write(file, Buffer.from(data, "base64"))
    return file
  }

  async close(): Promise<void> {
    for (const off of this.listeners) off()
    await this.session.connection
      .send("Target.disposeBrowserContext", { browserContextId: this.contextId })
      .catch(() => {})
  }
}

export async function openPage(origin: string): Promise<Page> {
  chrome ??= launchChrome(CHROME!)
  const { connection } = await chrome
  const { browserContextId } = await connection.send("Target.createBrowserContext", { disposeOnDetach: true })
  const { targetId } = await connection.send("Target.createTarget", { url: "about:blank", browserContextId })
  const { sessionId } = await connection.send("Target.attachToTarget", { targetId, flatten: true })
  const page = new Page(new CDPSession(connection, sessionId, targetId), origin, browserContextId)
  await Promise.all([
    page.session.send("Page.enable"),
    page.session.send("Runtime.enable"),
    page.session.send("Log.enable"),
    page.session.send("Network.enable"),
    page.session.send("Network.setCacheDisabled", { cacheDisabled: true }),
  ])
  await page.viewport(1000, 800)
  return page
}

/** The server a test opens: `label` names its screenshots. */
export interface Target {
  label: string
  origin(): string
  /** The server's stdout and stderr, printed when the test fails. */
  output?(): string
}

/** A test that gets a fresh page (own browser context) and saves a screenshot under /tmp/hamur-browser/<run>/ when it fails. */
export function browserTest(
  name: string,
  target: Target,
  body: (page: Page) => Promise<void>,
  timeout = TEST_TIMEOUT,
): void {
  const once = async () => {
    const page = await openPage(target.origin())
    try {
      await body(page)
    } catch (error) {
      const shot = await page
        .screenshot(`${target.label}-${name}`)
        .catch((caught) => `(no screenshot: ${String(caught)})`)
      const log = page.console.map((entry) => `  [${entry.level}] ${entry.text}`).join("\n")
      const server = target.output?.().trim().split("\n").slice(-30).join("\n")
      console.error(
        `screenshot: ${shot}\nconsole:\n${log || "  (empty)"}\ndocument requests: ${page.documents.join(", ")}${server ? `\nserver output:\n${server}` : ""}`,
      )
      throw error
    } finally {
      await page.close()
    }
  }
  test(name, () => withNetworkRetry(name, once), timeout * 2)
}

export async function editFile(root: string, file: string, edit: (source: string) => string): Promise<void> {
  const path = join(root, file)
  const source = await Bun.file(path).text()
  const next = edit(source)
  if (next === source) throw new Error(`The edit did not change ${file}`)
  await Bun.write(path, next)
}

/**
 * `editFile` through a rename: one change event for Bun's watcher. A plain write is a truncate and a write, and under
 * load the second event can arrive late and join a later edit of another file in one hot update, where Bun runs the
 * importer before the file it imports and the page keeps the old code.
 */
export async function editFileAtomically(root: string, file: string, edit: (source: string) => string): Promise<void> {
  const path = join(root, file)
  const source = await Bun.file(path).text()
  const next = edit(source)
  if (next === source) throw new Error(`The edit did not change ${file}`)
  await Bun.write(`${path}.tmp`, next)
  await rename(`${path}.tmp`, path)
}
