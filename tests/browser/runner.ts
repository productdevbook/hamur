import { beforeAll, describe, test } from "bun:test"
import { cp, mkdir, mkdtemp, rename, rm } from "node:fs/promises"
import { existsSync, readdirSync, readFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { basename, join } from "node:path"
import { pathToFileURL } from "node:url"
import { linkPackages } from "../utils/app.ts"
import { hotModules } from "../utils/bun-page.ts"
import { keepPages } from "../utils/pages.ts"
import { startOnFreePort } from "../utils/ports.ts"
import { recordNetworkChange, withNetworkRetry } from "./retry.ts"
import { CDPSession, launchChrome, type CDPConnection, type Chrome } from "../../packages/hamur/src/test/browser/cdp.ts"
import { onInterrupt } from "../../packages/hamur/src/test/processes.ts"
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

export const LIBRARIES = readdirSync(FIXTURES)
  .filter((name) => name.startsWith("conformance-"))
  .map((name) => name.slice("conformance-".length))
  .sort()

/** The libraries `@hamur/<name>` has an entry for (`./<library>` in its exports). */
export const entryLibraries = (name: string): string[] => {
  const { exports } = JSON.parse(readFileSync(join(REPO, "packages", name, "package.json"), "utf8")) as {
    exports: Record<string, unknown>
  }
  return LIBRARIES.filter((library) => `./${library}` in exports)
}

const NOT_EXPORTED = "qwik: @hamur/adapter-qwik exports no "
const RESUMES = "qwik: resumable, no hydration"
const NO_FIXTURE = (name: string) => `qwik: there is no ${name}-qwik fixture`
const OPEN = "qwik: open bug: "

/** The browser tests qwik reads differently or does not have, by the start of a test's or a library's `describe` name, each with its reason. */
const QWIK_READINGS: Record<string, string> = {
  "a Form post is one call of saveForm": `${NOT_EXPORTED}useForm or useAction, and Form action={fn} posts the document`,
  "a client submission goes submitting": `${NOT_EXPORTED}useForm or useAction, so /form shows no run state`,
  "a native post renders the failure's errors.title": `${NOT_EXPORTED}useAction, so /form shows no handler state`,
  "K56 · a like posts through an instance": `${NOT_EXPORTED}useForm, so /fetcher's forms have no instance state to show`,
  "K56 · while two instances post": `${NOT_EXPORTED}useForm, so /fetcher's forms have no instance state to show`,
  "two instances of one handler keep their own results": `${NOT_EXPORTED}useForm or useAction, so its fixture has no /keyless`,
  "K56 · /optimistic-run": `${NOT_EXPORTED}useForm or useOptimistic, so its fixture has no /optimistic-run`,
  "useForm(fn) follows the runs": `${NOT_EXPORTED}useForm, so its fixture has no /optimistic-run`,
  "K55 · a client Form post of createTodo": `${NOT_EXPORTED}useForm, so /todos shows no run state`,
  "K55 · an empty client post": `${NOT_EXPORTED}useForm, so /todos cannot show the failure of a post`,
  "K55 · a Form of removeTodo": `${NOT_EXPORTED}useForm, so /todos cannot show the value of a post`,
  "K57 ·": `${NOT_EXPORTED}useAction or useFormStatus`,
  "a form running a handler through the stub": `${NOT_EXPORTED}useAction or useFormStatus`,
  "the server renders useAction's initial state": `${NOT_EXPORTED}useAction`,
  "two rapid run calls": `${NOT_EXPORTED}useAction`,
  "a client submission with an issue": `${NOT_EXPORTED}useForm, so its fixture has no /signup`,
  "a failed native post renders aria-invalid": `${NOT_EXPORTED}useForm, so its fixture has no /signup`,
  "each todo form posts to its own instance": `${NOT_EXPORTED}useForm, so its fixture has no /todoforms`,
  "with JavaScript off a Form action={fn} post": `${NOT_EXPORTED}useAction, so /useaction shows no function state`,
  "with JavaScript on a Form action={fn}": `${NOT_EXPORTED}useAction, and Form action={fn} posts the document`,
  "with JavaScript off an invalid post": `${NOT_EXPORTED}useForm, so its fixture has no /signup`,
  "after a client submission with an issue": `${NOT_EXPORTED}useForm, so its fixture has no /signup`,
  "K71 ·": `${NOT_EXPORTED}useAsyncData(handler) form for a server function or useAction, so its fixture has no /k71`,
  "K72 ·": `${NOT_EXPORTED}useAsyncData(handler) form for a server function, so its fixture has no /k72`,
  "K73 ·": `${NOT_EXPORTED}useAsyncData(handler) form for a server function, so its fixture has no /k73`,
  "K74 ·": `${NOT_EXPORTED}useAsyncData(handler) form for a server function, so its fixture has no /k74`,
  "K75 ·": `${NOT_EXPORTED}useAsyncData(handler) form for a server function, so its fixture has no /k75`,
  "K76 ·": `${NOT_EXPORTED}useAction, so its fixture has no /k76`,
  "K81 ·": `${NOT_EXPORTED}useAction or useAsyncData(handler) form, so its fixture has no /k81`,
  "after a rebuild check() resolves true": `${NOT_EXPORTED}useAppUpdate`,
  "K60 · /k60 ·": `${NOT_EXPORTED}onBeforeRouteLeave, so its fixture has no /k60`,
  "K65 (4) ·": `${NOT_EXPORTED}useAnnouncer, so its fixture has no /k65-announce`,
  "K69 ·": `${RESUMES}, so there is no lazy hydration to defer and its fixture has no /k69-lazy`,
  "K70 ·": `${RESUMES}, so islands have nothing to save and its fixture has no /islands or /server-island`,
  "/docs-intro's layout reads useMarkdownPage()": `${NOT_EXPORTED}useMarkdownPage, so its fixture has no /docs-intro`,
  "a MyButtonLink": `${NOT_EXPORTED}useLink, so its fixture has no /use-link`,
  "the button of a MyButtonLink": `${NOT_EXPORTED}useLink, so its fixture has no /use-link`,
  "cancel() in onBeforeNavigate": `${NOT_EXPORTED}onBeforeNavigate, so its fixture has no /navhooks`,
  "onAfterNavigate runs once on hydration": `${NOT_EXPORTED}onAfterNavigate, so its fixture has no /navhooks`,
  "text typed into a textarea is back": `${NOT_EXPORTED}useSnapshot, so its fixture has no /snapshot`,
  "K29 · useFetch runs again when its page mounts": `${NOT_EXPORTED}getCachedData option, so its fixture has no /calls-cached`,
  "K27 · /app-info keeps the app:adapter output": `${NOT_EXPORTED}useRuntimeConfig or useApp, so its /app-info shows the navigation state alone`,
  "useRuntimeConfig() shows the public value": `${NOT_EXPORTED}useRuntimeConfig`,
  "K28 · a page that throws while it hydrates": `${RESUMES}: the page's component does not run on load`,
  "K49 (b) ·": `${RESUMES}: the reloaded page loads no page chunk before an event, so there is no second chunk error`,
  "conformance-qwik · preview with @hamur/icon": "qwik: @hamur/icon has no qwik entry",
  'conformance-qwik · dev with icon.provider "none"': "qwik: @hamur/icon has no qwik entry",
  "conformance-qwik · preview with @hamur/image": "qwik: @hamur/image has no qwik entry",
  "conformance-qwik · preview with server.syncedState": `${NOT_EXPORTED}useSyncedState`,
  "two calls within the ttl reload once": "qwik: reload-app-pages.ts writes no qwik page",
  "useState keeps its value after reloadApp": "qwik: reload-app-pages.ts writes no qwik page",
  "hydration mismatch report · qwik": `${RESUMES}, so there is no mismatch to report`,
  "K28 · a page that throws during a client navigation": `${OPEN}a render error in a client navigation shows the root Catch's message, not the error page`,
  "K32 · the useHead of a child that throws": `${OPEN}the head entry of a component whose render threw on the server stays after the page is left`,
  "K48 · a client navigation to a prerendered useFetch page": `${OPEN}a client navigation reads the page's payload file twice`,
  "K68 · qwik · /k68-nav → /deferred": `${OPEN}a client navigation shows the settled value with no fallback first`,
  "signing out refreshes the page":
    "qwik: Form action={fn} posts the document, whose answer still renders with the request's session",
  "K20 step 6 · qwik:": `${OPEN}an edit of the app root reloads the dev page more than once`,
  "a client plugin edit reloads the page once; qwik:": `${OPEN}an edit reloads the dev page more than once`,
  "groups-qwik": NO_FIXTURE("groups"),
  "layout-qwik": NO_FIXTURE("layout"),
  "svg-qwik": NO_FIXTURE("svg"),
  "head-loader-qwik": NO_FIXTURE("head-loader"),
}

/** By library. */
const READINGS: Record<string, Record<string, string>> = { qwik: QWIK_READINGS }

/** Why `library` does not run the test or `describe` called `name`, or `undefined` when it runs it. */
export const readingOf = (library: string | undefined, name: string): string | undefined =>
  library === undefined
    ? undefined
    : Object.entries(READINGS[library] ?? {}).find(([prefix]) => name.startsWith(prefix))?.[1]

/** `describe` of one library's block, skipped with its reason when the library reads it differently or does not have it. */
export function libraryDescribe(library: string, name: string, body: () => void): void {
  const reading = readingOf(library, name)
  ;(reading ? describe.skip : describe)(reading ? `${name} [${reading}]` : name, body)
}

/** qwik: Qwik's `Catch` answers 500 when it catches before the first byte, so the browser logs the document's status. */
export const caughtBeforeFirstByte =
  (library: string) =>
  (entry: ConsoleEntry): boolean =>
    library === "qwik" && entry.text.includes("the server responded with a status of 500")

/** The scripts the page loaded that hold one of `texts`: a resumed page loads no component's render code before it runs it. */
export async function scriptsHolding(page: Page, texts: readonly string[]): Promise<string[]> {
  const scripts = [...new Set(page.requests)].filter(
    (url) => url.startsWith(page.origin) && new URL(url).pathname.endsWith(".js"),
  )
  const sources = await Promise.all(scripts.map((url) => fetch(url).then((response) => response.text())))
  return scripts.filter((_, index) => texts.some((text) => sources[index]!.includes(text)))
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

/**
 * `describe`, skipped with a message when Chrome is missing or the suite runs outside `bun run test:browser`, and with its
 * reason when it is one `library`'s and the library reads it differently or does not have it.
 */
export function browserDescribe(name: string, body: () => void, library?: string): void {
  const reason = !enabled
    ? "run `bun run test:browser`"
    : !CHROME
      ? "no Chrome found: set CHROME_PATH or install google-chrome/chromium"
      : undefined
  if (reason && enabled && !warned) {
    warned = true
    console.warn(`browser conformance skipped: ${reason}`)
  }
  const reading = reason ? undefined : readingOf(library, name)
  ;(reason || reading ? describe.skip : describe)(
    reason ? `${name} (skipped: ${reason})` : reading ? `${name} [${reading}]` : name,
    body,
  )
}

interface Started {
  /** The process that serves it, which leads its own process group; none for a generated fixture. */
  pid?(): number
  origin: string
  root: string
  output(): string
  stop(): Promise<void>
  /** Stops the server and starts it again on the same port and copy; a generated fixture has no server and throws. */
  restart(): Promise<void>
}

const running = new Set<Started>()

/** The copies `preview(library)` serves, for every file of the worker. */
const shared = new Set<string>()

let reaper: Bun.Subprocess<"pipe", "ignore", "ignore"> | undefined

/**
 * Ends the process group `pid` and removes `folder` once this worker ended. Under `bun test --parallel` the hooks of a preload
 * run around every file and no `exit` listener runs, so a shell whose stdin closes with the worker does it.
 */
function endWithWorker(pid: number, folder: string): void {
  reaper ??= Bun.spawn(
    [
      "/bin/sh",
      "-c",
      `ended=$(cat); echo "$ended" | while read -r pid folder; do kill -KILL "-$pid"; done; sleep 1; echo "$ended" | while read -r pid folder; do rm -rf "$folder"; done`,
    ],
    { stdin: "pipe", stdout: "ignore", stderr: "ignore", detached: true },
  )
  reaper.unref()
  reaper.stdin.write(`${pid} ${folder}\n`)
  void reaper.stdin.flush()
}

async function copyFixture(
  library: string,
  label: string,
  source = join(FIXTURES, `conformance-${library}`),
): Promise<string> {
  const root = await mkdtemp(join(tmpdir(), `hamur-browser-${label}-${library}-`))
  await cp(source, root, {
    recursive: true,
    filter: (source) => !/(^|[\\/])(node_modules|\.output|\.hamur)$|\.test\.ts$/.test(source),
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

/** Within the 5 s `bun test` gives an `afterAll`; `hamur dev` itself allows its runner 5 s to close. */
const STOP_GRACE = 3_000

const signalGroup = (child: Bun.Subprocess, signal: NodeJS.Signals) => {
  try {
    process.kill(-child.pid, signal)
  } catch {}
}

async function startCliOn(port: number, root: string, command: "dev" | "preview"): Promise<Started> {
  // Its own process group, so a stop also ends the runner and SSR processes `hamur dev` starts.
  const spawn = () =>
    Bun.spawn([process.execPath, CLI, command, root, "--port", String(port), "--host", "127.0.0.1"], {
      cwd: root,
      env: { ...process.env, NODE_ENV: command === "dev" ? "development" : "production" },
      stdin: "ignore",
      stdout: "pipe",
      stderr: "pipe",
      detached: true,
    })
  let child = spawn()
  let output = collect(child)
  const forget = onInterrupt(() => signalGroup(child, "SIGKILL"))
  const origin = `http://127.0.0.1:${port}`
  const kill = async () => {
    child.kill("SIGTERM")
    let timer: ReturnType<typeof setTimeout> | undefined
    const exited = await Promise.race([
      child.exited.then(() => true),
      new Promise<boolean>((done) => (timer = setTimeout(done, STOP_GRACE, false))),
    ])
    clearTimeout(timer)
    signalGroup(child, "SIGKILL")
    if (!exited) await child.exited
  }
  const halt = async () => {
    running.delete(started)
    await kill()
    forget()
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
    pid: () => child.pid,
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
  if (!started) {
    previews.set(library, (started = sharedPreview(library)))
    started.catch(() => previews.delete(library))
  }
  return started
}

async function sharedPreview(library: string): Promise<Started> {
  const root = await builtFixture(library)
  shared.add(root)
  const started = await startCli(root, "preview")
  endWithWorker(started.pid!(), root)
  return started
}

/** `hamur build` then `hamur preview` of a temp copy of `conformance-<library>` that `prepare` changes first; not shared. It has the home page, `pages` and what they link to, and the ones `prepare` writes. */
export function previewChanged(
  library: string,
  label: string,
  prepare: (root: string) => Promise<void>,
  pages: readonly string[] = [],
): Promise<Started> {
  return buildAndPreview(library, label, async (root) => {
    await keepPages(root, pages)
    await prepare(root)
  })
}

/** `hamur build` then `hamur preview` of a temp copy of `tests/fixtures/<name>` that `prepare` may change first; not shared. */
export function previewFixture(
  name: string,
  label: string,
  prepare?: (root: string) => Promise<void>,
): Promise<Started> {
  return buildAndPreview(name, label, prepare, "build", join(FIXTURES, name))
}

/** The URL a preview serves the file of island chunk `key` at, from its build's manifest: the import map names no island chunk. */
export function islandChunkURL(started: Started, key: string): string {
  const manifest = JSON.parse(readFileSync(join(started.root, ".output/server/manifest.json"), "utf8")) as {
    islands?: { chunks: Record<string, { js: string[] }> }
  }
  const url = manifest.islands?.chunks[key]?.js[0]
  if (!url) throw new Error(`The build in ${started.root} has no island chunk ${key}`)
  return new URL(url, started.origin).href
}

/** The URL a preview serves its build's chunk graph at. */
export function chunkGraphURL(started: Started): string {
  const manifest = JSON.parse(readFileSync(join(started.root, ".output/server/manifest.json"), "utf8")) as {
    importMap: Record<string, string>
  }
  return new URL(manifest.importMap["#hamur-chunk/graph"]!, started.origin).href
}

/** `hamur build` again over the copy a preview serves, then starts the preview again so it serves that second build. */
export async function rebuild(started: Started, name: string): Promise<void> {
  await buildCopy(started.root, "build", name)
  await started.restart()
}

/** `previewChanged` with `hamur generate`. */
export function generateAndPreview(
  library: string,
  label: string,
  prepare?: (root: string) => Promise<void>,
  pages: readonly string[] = [],
): Promise<Started> {
  return buildAndPreview(
    library,
    label,
    async (root) => {
      await keepPages(root, pages)
      await prepare?.(root)
    },
    "generate",
  )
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

async function startChrome(): Promise<Chrome> {
  const started = await launchChrome(CHROME!)
  endWithWorker(started.pid, started.profile)
  return started
}

/** Stops the servers a file left running; the preload's `afterAll`. Chrome and the shared previews end with the worker. */
export async function stopLeftovers(): Promise<void> {
  const left = [...running].filter((started) => !shared.has(started.root))
  const results = await Promise.allSettled(left.map((started) => started.stop()))
  const failed = results.find((result) => result.status === "rejected")
  if (failed) throw failed.reason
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

/** What Bun's client sends to get the updates (`s` and a letter per topic, `h` for hot updates), after it printed that it is connected. */
const HMR_SUBSCRIBE = /^s[a-zA-Z]*h/

/**
 * True at the next idle period of the page, after the idle callbacks it queued before; false when none comes in `timeout` ms. A commit
 * that answers a mouse event can leave Chrome waiting for a frame nobody asked for, and it starts no idle period before one comes
 * (crbug.com/454038686), so a page that stays without one is asked for a frame.
 */
const nextIdle = (timeout: number) => `new Promise((resolve) => {
  const frames = setInterval(() => requestAnimationFrame(() => {}), 100)
  requestIdleCallback(({ didTimeout }) => { clearInterval(frames); resolve(!didTimeout) }, { timeout: ${timeout} })
})`

export class Page {
  readonly console: ConsoleEntry[] = []
  readonly documents: string[] = []
  /** Every URL the page requested, in order. */
  readonly requests: string[] = []
  /** Every `/_bun/client/*.js` URL the page requested, in order. */
  readonly clientScripts: string[] = []
  /** The modules each hot update of Bun replaces, in order. */
  readonly hotUpdates: string[][] = []
  /** The id of the element the app renders into (config `app.rootId`). */
  rootId = "__hamur"
  private loads = 0
  private hotSubscriptions = 0
  /** The requests without an end so far, by id; `document` is the loader id of the document that sent each. */
  private inFlight = new Map<string, { url: string; document: string }>()
  private listeners: Array<() => void>

  constructor(
    readonly session: CDPSession,
    readonly origin: string,
    readonly contextId: string,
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
        this.inFlight.set(params.requestId, { url: params.request.url, document: params.loaderId })
        this.requests.push(params.request.url)
        if (params.type === "Document") this.documents.push(params.request.url)
        if (/\/_bun\/client\/[^?#]*\.js(?:[?#]|$)/.test(params.request.url)) this.clientScripts.push(params.request.url)
      }),
      session.on("Network.loadingFinished", (params) => void this.inFlight.delete(params.requestId)),
      session.on("Network.loadingFailed", (params) => {
        this.inFlight.delete(params.requestId)
        if (String(params.errorText).includes("ERR_NETWORK_CHANGED")) recordNetworkChange()
      }),
      // Chrome may tell no end of a request whose document another one replaced.
      session.on("Page.frameNavigated", ({ frame }) => {
        if (frame.parentId) return
        for (const [id, { document }] of this.inFlight) if (document !== frame.loaderId) this.inFlight.delete(id)
      }),
      session.on("Page.loadEventFired", () => void this.loads++),
      session.on("Network.webSocketFrameReceived", ({ response }) => {
        const modules = response.opcode === 2 ? hotModules(atob(response.payloadData)) : undefined
        if (modules) this.hotUpdates.push(modules)
      }),
      session.on("Network.webSocketFrameSent", ({ response }) => {
        if (HMR_SUBSCRIBE.test(String(response.payloadData))) this.hotSubscriptions++
      }),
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

  /**
   * Waits until two idle periods of the page in a row pass with no request sent or in flight, so its idle work (the
   * payload list, visible links' prefetches) is done; the second period covers idle work the first one queued. A
   * request that never ends, such as an EventSource, keeps it waiting. The last value of a time-out says whether the page
   * was idle and which requests it sent and had in flight in its last period.
   */
  async waitForQuiet(timeout = WAIT): Promise<void> {
    let rounds = 0
    await this.waitFor(
      async () => {
        const before = this.requests.length
        const idle = await this.evaluate<boolean>(nextIdle(timeout))
        const sent = this.requests.slice(before)
        const inFlight = [...this.inFlight.values()].map(({ url }) => url)
        rounds = idle && !inFlight.length && !sent.length ? rounds + 1 : 0
        return { rounds, idle, sent, inFlight }
      },
      ({ rounds }) => rounds >= 2,
      "two idle periods of the page with no request sent or in flight",
      timeout,
    )
  }

  async goto(path: string): Promise<void> {
    const loads = this.loads
    const subscribed = this.hotSubscriptions
    const result = await this.session.send("Page.navigate", { url: new URL(path, this.origin).href })
    if (result.errorText) throw new Error(`Page.navigate ${path}: ${result.errorText}`)
    await this.waitFor(
      async () => this.loads,
      (count) => count > loads,
      `the load event of ${path}`,
    )
    await this.settle()
    if (await this.evaluate<boolean>(`typeof self[Symbol.for("bun:hmr")] === "function"`))
      await this.waitForHotSocket(subscribed + 1)
  }

  /**
   * Waits until the page asked Bun for hot updates `times` times since it opened, once for each document it loaded by default,
   * and the server read it: Bun sends an update only to the pages it knows when it bundled it, and a busy server reads late.
   */
  async waitForHotSocket(times = this.documents.length): Promise<void> {
    await this.waitFor(
      async () => this.hotSubscriptions,
      (count) => count >= times,
      "the page to ask Bun for hot updates",
    )
    // The server answers this after it read what the page sent before.
    await (await fetch(new URL("/_hamur/reload", this.origin))).arrayBuffer()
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

  /** Holds the requests whose URL path is `path` until `release`; call it before the page sends them. */
  async holdRequests(path: string): Promise<{ held(): number; release(): Promise<void> }> {
    const ids: string[] = []
    let released = false
    const send = (requestId: string) => this.session.send("Fetch.continueRequest", { requestId }).catch(() => {})
    this.listeners.push(
      this.session.on("Fetch.requestPaused", (params) => {
        if (released || new URL(params.request.url).pathname !== path) void send(params.requestId)
        else ids.push(params.requestId)
      }),
    )
    await this.session.send("Fetch.enable", { patterns: [{ urlPattern: `*${path}*` }] })
    return {
      held: () => ids.length,
      release: async () => {
        released = true
        await Promise.all(ids.map(send))
      },
    }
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

/** A browser context of the worker's Chrome, started again when it ended: one lost Chrome must not fail every later test. */
async function newContext(): Promise<{ connection: CDPConnection; browserContextId: string }> {
  chrome ??= startChrome()
  const { connection } = await chrome
  if (connection.isClosed()) {
    const lost = chrome
    await (await lost).close()
    if (chrome === lost) chrome = startChrome()
    return newContext()
  }
  const { browserContextId } = await connection.send("Target.createBrowserContext", { disposeOnDetach: true })
  return { connection, browserContextId }
}

export async function openPage(origin: string): Promise<Page> {
  const { connection, browserContextId } = await newContext()
  return openIn(connection, browserContextId, origin)
}

/** Another tab beside `page`: they share their cookies, and closing `page` closes it. */
export const openTab = (page: Page): Promise<Page> => openIn(page.session.connection, page.contextId, page.origin)

async function openIn(connection: CDPConnection, browserContextId: string, origin: string): Promise<Page> {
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
      const updates = page.hotUpdates
        .map((ids) => `  ${ids.length} modules: ${ids.slice(0, 20).join(", ")}${ids.length > 20 ? ", …" : ""}`)
        .join("\n")
      const server = target.output?.().trim().split("\n").slice(-30).join("\n")
      console.error(
        `screenshot: ${shot}\nconsole:\n${log || "  (empty)"}\ndocument requests: ${page.documents.join(", ")}\nhot updates:\n${updates || "  (none)"}${server ? `\nserver output:\n${server}` : ""}`,
      )
      throw error
    } finally {
      await page.close()
    }
  }
  const reading = readingOf(
    LIBRARIES.find((library) => target.label.startsWith(`${library}-`)),
    name,
  )
  if (reading) test.skip(`${name} [${reading}]`, () => withNetworkRetry(name, once))
  else test(name, () => withNetworkRetry(name, once), { timeout: timeout * 2 })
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

/** The file name of every client chunk of the build in `root`: each the import map names and each the chunk graph lists. */
export async function chunkFileNames(root: string): Promise<Set<string>> {
  const manifest = JSON.parse(readFileSync(join(root, ".output/server/manifest.json"), "utf8")) as {
    importMap: Record<string, string>
  }
  const graphURL = manifest.importMap["#hamur-chunk/graph"]!
  const graph = (await Bun.file(join(root, ".output/public", graphURL)).json()) as { files: string[] }
  return new Set([
    ...Object.values(manifest.importMap).map((url) => url.split("/").at(-1)!),
    ...graph.files.map((file) => `${file}.js`),
  ])
}
