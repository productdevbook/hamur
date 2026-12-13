import { DiagnosticError, diagnostic } from "../../shared/diagnostics/index.ts"
import { buildLogger } from "../../log/index.ts"
import { DEFAULT_APP_ID, defaultRootId, historyField } from "../../shared/app-id.ts"
import { activeApp, activeServed, underBase } from "../app.ts"
import { onInterrupt } from "../processes.ts"
import { launchChrome, openCdpPage, type Chrome } from "./cdp.ts"
import { PageError, type Driver, type ImageFormat, type Modifier } from "./driver.ts"
import { checkBackend, findChrome, type Backend } from "./find.ts"
import { closeWebViews, openWebView, stopWebViews } from "./webview.ts"

export type PageWait = "hydration" | "load"

export interface CreatePageOptions {
  width?: number
  height?: number
  backend?: Backend
  wait?: PageWait
}

export interface ConsoleMessage {
  type: string
  text: string
}

export interface PageRequest {
  url: string
  type: string
}

/** One page of a real browser. */
export interface TestPage {
  readonly url: string
  readonly consoleMessages: ReadonlyArray<ConsoleMessage>
  readonly requests: ReadonlyArray<PageRequest>
  goto(path: string, options?: { wait?: PageWait }): Promise<void>
  back(): Promise<void>
  forward(): Promise<void>
  reload(): Promise<void>
  click(selector: string, options?: { timeout?: number }): Promise<void>
  type(selector: string, text: string): Promise<void>
  press(key: string, options?: { modifiers?: Modifier[] }): Promise<void>
  evaluate<T = unknown>(script: string | (() => T | Promise<T>)): Promise<T>
  waitFor(selector: string, options?: { timeout?: number }): Promise<void>
  text(selector?: string): Promise<string>
  html(selector?: string): Promise<string>
  problems(allow?: (message: ConsoleMessage) => boolean): string[]
  screenshot(options?: { format?: ImageFormat; quality?: number }): Promise<Blob>
  close(): Promise<void>
}

const WAIT = 10_000
const POLL_MS = 50
const ROOT_ID = defaultRootId(DEFAULT_APP_ID)
const MARK = "__hamurTestPage"
const ABSOLUTE = /^[a-z][a-z\d+.-]*:/i
const CONSOLE_TYPES = new Set(["log", "info", "warn", "error", "debug"])
const RENAMED: Record<string, string> = { warning: "warn", assert: "error", verbose: "debug" }
const PROBLEMS = new Set(["error", "warn", "exception"])
const READY = `(() => ({ state: document.readyState, key: Boolean(history.state && history.state.${historyField("Key", DEFAULT_APP_ID)}), module: Boolean(document.querySelector('script[type="module"]')) }))()`
// webkit has no DevTools events: the page records its console calls and uncaught errors, and each step of the test page collects them.
const RECORDER = `(() => {
  let queue = window.__hamurTestConsole;
  if (!queue) {
    queue = window.__hamurTestConsole = [];
    const show = (value) => {
      if (typeof value === "string") return value;
      if (value instanceof Error) return value.stack && !value.stack.includes(String(value)) ? \`\${value}\\n\${value.stack}\` : String(value.stack ?? value);
      try { return JSON.stringify(value) ?? String(value); } catch { return String(value); }
    };
    for (const type of ["log", "info", "warn", "error", "debug"]) {
      const original = console[type];
      console[type] = (...args) => {
        queue.push({ type, text: args.map(show).join(" ") });
        return original.apply(console, args);
      };
    }
    addEventListener("error", (event) => queue.push({ type: "exception", text: event.error === undefined || event.error === null ? String(event.message) : show(event.error) }));
    addEventListener("unhandledrejection", (event) => queue.push({ type: "exception", text: \`Uncaught (in promise) \${show(event.reason)}\` }));
  }
  return queue.splice(0);
})()`
const FRAMES =
  "new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(() => resolve(true), 50))))"

const pages = new Set<TestPage>()
let chrome: Promise<Chrome> | undefined
let webViews: (() => void) | undefined
let webViewFailed = false
let pageSeq = 0

const sleep = (ms: number) => new Promise<void>((done) => setTimeout(done, ms))
const message = (error: unknown) => (error instanceof Error ? error.message : String(error))
const consoleType = (type: string) => {
  const renamed = RENAMED[type] ?? type
  return CONSOLE_TYPES.has(renamed) ? renamed : "log"
}

function describeArg(arg: unknown): string {
  if (typeof arg === "string") return arg
  if (arg && typeof arg === "object" && "type" in arg) {
    const remote = arg as { value?: unknown; description?: string; type: string }
    if (remote.value !== undefined)
      return typeof remote.value === "string" ? remote.value : JSON.stringify(remote.value)
    return remote.description ?? remote.type
  }
  try {
    return JSON.stringify(arg) ?? String(arg)
  } catch {
    return String(arg)
  }
}

async function within<T>(work: Promise<T>, timeout: number, late: () => string): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined
  const expired = new Promise<never>((_, fail) => {
    timer = setTimeout(() => fail(new Error(late())), timeout)
  })
  work.catch(() => {})
  try {
    return await Promise.race([work, expired])
  } finally {
    clearTimeout(timer)
  }
}

/** Reads until `read` gives a value other than `undefined`, every 50 ms; an error (a document being replaced) is one more try. */
async function poll<T>(read: () => Promise<T | undefined>, timeout: number): Promise<T | undefined> {
  const end = Date.now() + timeout
  for (;;) {
    try {
      const value = await within(read(), Math.max(1, end - Date.now()), () => "late")
      if (value !== undefined) return value
    } catch {}
    if (Date.now() >= end) return undefined
    await sleep(POLL_MS)
  }
}

function pickBackend(asked: Backend | undefined): Backend {
  if (asked) return asked
  if (typeof Bun === "undefined" || typeof Bun.WebView !== "function" || !Bun.isMainThread) return "cdp"
  return webViewFailed ? "cdp" : "chrome"
}

function usingWebViews(): void {
  webViews ??= onInterrupt(closeWebViews)
}

function startChrome(path: string): Promise<Chrome> {
  const started = launchChrome(path)
  chrome = started
  started.catch(() => {
    if (chrome === started) chrome = undefined
  })
  return started
}

async function openDriver(
  backend: Backend,
  asked: Backend | undefined,
  width: number,
  height: number,
): Promise<Driver> {
  if (backend === "webkit") {
    if (process.platform !== "darwin" || typeof Bun === "undefined")
      throw new DiagnosticError(
        "HAMUR_E1332",
        diagnostic("HAMUR_E1332", { subject: 'backend "webkit"', problem: "runs on macOS only" }),
      )
    usingWebViews()
    return openWebView("webkit", { width, height })
  }
  const path = findChrome()
  if (!path) throw new DiagnosticError("HAMUR_E1333", diagnostic("HAMUR_E1333", {}))
  if (backend === "chrome") {
    if (typeof Bun === "undefined" || typeof Bun.WebView !== "function")
      throw new DiagnosticError(
        "HAMUR_E1332",
        diagnostic("HAMUR_E1332", {
          subject: 'backend "chrome"',
          problem: 'needs Bun.WebView; use backend "cdp" outside bun',
        }),
      )
    usingWebViews()
    try {
      return await openWebView("chrome", { width, height, url: (await (chrome ?? startChrome(path))).url })
    } catch (error) {
      if (asked) throw error
      webViewFailed = true
      buildLogger("hamur/test").warn(`Bun.WebView could not start (${message(error)}); using the CDP client`)
    }
  }
  return openCdpPage(await (chrome ?? startChrome(path)), width, height)
}

/** Closes the Chrome launched for `"cdp"`; its pages are gone with it. */
async function closeChrome(): Promise<void> {
  const started = chrome
  chrome = undefined
  if (started) await (await started.catch(() => undefined))?.close()
}

/** Closes the browsers `hamur/test` started; the pages in them are gone with them. */
async function closeBrowser(): Promise<void> {
  try {
    await closeChrome()
  } finally {
    if (webViews) {
      const release = webViews
      webViews = undefined
      try {
        await stopWebViews()
      } finally {
        release()
      }
    }
  }
}

/** Teardown: every open test page, then the browsers. */
export async function closeBrowsers(): Promise<void> {
  try {
    await Promise.allSettled([...pages].map((page) => page.close()))
  } finally {
    await closeBrowser()
  }
}

function relativeError(name: string, path: string): Error {
  return new Error(
    `hamur/test: ${name}(${JSON.stringify(path)}) needs a test app with a port; call setup({ browser: true }) or pass an absolute URL`,
  )
}

function appURL(name: string, path: string): string {
  if (!activeApp()) throw relativeError(name, path)
  const served = activeServed()
  if (!served)
    throw new DiagnosticError(
      "HAMUR_E1327",
      diagnostic("HAMUR_E1327", {
        function: name,
        problem: "ran before setup finished; call it inside a test or a hook",
      }),
    )
  if (served.origin === undefined) throw relativeError(name, path)
  return new URL(underBase(served.baseURL, path), served.origin).href
}

/** Opens a test page on `path` (`about:blank` without one), waiting as `goto` does. */
export async function createPage(path?: string, options: CreatePageOptions = {}): Promise<TestPage> {
  const asked = checkBackend(options.backend)
  const { width = 1280, height = 720, wait = "hydration" } = options
  const opened = path !== undefined && ABSOLUTE.test(path) ? path : undefined
  if (path !== undefined && opened === undefined) appURL("createPage", path)
  const messages: ConsoleMessage[] = []
  const push = (type: string, text: string) => void messages.push({ type, text })
  const driver = await openDriver(pickBackend(asked), asked, width, height)
  const { page, state } = wrap(driver, messages, opened, wait)
  try {
    if (driver.send && driver.on) await listen(driver, state, push)
    if (path !== undefined) await page.goto(path)
  } catch (error) {
    await page.close()
    throw error
  }
  return page
}

interface PageState {
  current: string
  requests: PageRequest[]
}

async function listen(driver: Driver, state: PageState, push: (type: string, text: string) => void): Promise<void> {
  const on = driver.on!
  const send = driver.send!
  on("Runtime.consoleAPICalled", (params) =>
    push(consoleType(String(params.type)), (params.args as unknown[]).map(describeArg).join(" ")),
  )
  on("Runtime.exceptionThrown", (params) =>
    push("exception", String(params.exceptionDetails.exception?.description ?? params.exceptionDetails.text)),
  )
  on("Log.entryAdded", ({ entry }) => {
    if (typeof entry.url === "string" && entry.url.endsWith("/favicon.ico")) return
    push(consoleType(String(entry.level)), String(entry.text))
  })
  on(
    "Network.requestWillBeSent",
    (params) => void state.requests.push({ url: String(params.request.url), type: String(params.type ?? "Other") }),
  )
  for (const domain of ["Page", "Runtime", "Log", "Network"]) await send(`${domain}.enable`)
}

export function wrap(
  driver: Driver,
  messages: ConsoleMessage[],
  opened: string | undefined,
  defaultWait: PageWait,
): { page: TestPage; state: PageState } {
  const state: PageState = { current: "about:blank", requests: [] }
  let closed = false
  let cleared = false
  const open = () => {
    if (closed) throw new DiagnosticError("HAMUR_E1336", diagnostic("HAMUR_E1336", {}))
  }
  const rootId = () => activeServed()?.rootId ?? ROOT_ID
  const resolve = (name: string, path: string) =>
    ABSOLUTE.test(path) ? path : opened !== undefined ? new URL(path, opened).href : appURL(name, path)
  const read = <T>(expression: string) => driver.evaluate(expression) as Promise<T>

  /** On `"chrome"` every view shares one profile: the origin's cookies and storage go before the page's first visit. */
  const clearOnce = async (url: string) => {
    if (driver.backend !== "chrome" || cleared || !/^https?:/i.test(url)) return
    cleared = true
    await driver.send!("Network.clearBrowserCookies")
    await driver.send!("Storage.clearDataForOrigin", { origin: new URL(url).origin, storageTypes: "all" })
  }

  const settle = async (label: string) => {
    const seen: { state?: string } = {}
    const done = await poll(async () => {
      const ready = await read<{ state: string; key: boolean; module: boolean }>(READY)
      seen.state = ready.state
      if (ready.state !== "complete" || (!ready.key && ready.module)) return undefined
      await read(FRAMES)
      return true
    }, WAIT)
    if (!done)
      throw new DiagnosticError(
        "HAMUR_E1335",
        diagnostic("HAMUR_E1335", {
          subject: label,
          problem: `did not hydrate within ${WAIT} ms (readyState ${JSON.stringify(seen.state ?? "loading")}, history.state has no hamurKey)`,
        }),
      )
  }

  const loaded = async (label: string) => {
    if (
      !(await poll(async () => ((await read<string>("document.readyState")) === "complete" ? true : undefined), WAIT))
    )
      throw new DiagnosticError(
        "HAMUR_E1335",
        diagnostic("HAMUR_E1335", { subject: label, problem: `did not load within ${WAIT} ms` }),
      )
  }

  const collect = async () => {
    if (driver.on || closed) return
    try {
      messages.push(...(await within(read<ConsoleMessage[]>(RECORDER), 2_000, () => "late")))
    } catch {}
  }

  const arrive = async (label: string, wait: PageWait) => {
    await collect()
    await (wait === "hydration" ? settle(label) : loaded(label))
  }

  const stamp = async () => {
    const token = `${Date.now()}-${++pageSeq}`
    await read(`(window.${MARK} = ${JSON.stringify(token)}, true)`)
    return token
  }

  /** Waits until the document is a new one (`token` gone) or, for a step in history, the location changed. */
  const left = async (name: string, token: string, from?: string) => {
    const changed = `window.${MARK} !== ${JSON.stringify(token)}${from === undefined ? "" : ` || location.href !== ${JSON.stringify(from)}`}`
    if (!(await poll(async () => ((await read<boolean>(changed)) ? true : undefined), WAIT)))
      throw new DiagnosticError(
        "HAMUR_E1335",
        diagnostic("HAMUR_E1335", {
          subject: `${name}()`,
          problem: `did not leave ${from ?? state.current} within ${WAIT} ms`,
        }),
      )
  }

  const step = async (name: "back" | "forward", call: string) => {
    open()
    const from = await read<string>("location.href")
    const token = await stamp()
    await read(`(${call}, true)`)
    await left(name, token, from)
    await arrive(new URL(await read<string>("location.href")).pathname, defaultWait)
  }

  const find = async (name: string, selector: string, timeout: number) => {
    const found = await poll(
      async () =>
        (await read<boolean>(`Boolean(document.querySelector(${JSON.stringify(selector)}))`)) ? true : undefined,
      timeout,
    )
    if (!found)
      throw new DiagnosticError(
        "HAMUR_E1335",
        diagnostic("HAMUR_E1335", {
          subject: `${name}(${JSON.stringify(selector)})`,
          problem: `found no element within ${timeout} ms`,
        }),
      )
  }

  const readElement = async (name: string, selector: string, expression: string) => {
    const value = await poll(
      async () =>
        (await read<string | null>(
          `(() => { const node = document.querySelector(${JSON.stringify(selector)}); return node ? ${expression} : null; })()`,
        )) ?? undefined,
      WAIT,
    )
    if (value === undefined)
      throw new DiagnosticError(
        "HAMUR_E1335",
        diagnostic("HAMUR_E1335", {
          subject: `${name}(${JSON.stringify(selector)})`,
          problem: `found no element within ${WAIT} ms`,
        }),
      )
    return value
  }

  const clickOn = async (name: string, selector: string, timeout: number) => {
    const end = Date.now() + timeout
    await find(name, selector, timeout)
    await driver.click(selector, Math.max(1, end - Date.now()))
  }

  const page: TestPage = {
    get url() {
      return state.current
    },
    get consoleMessages() {
      return messages
    },
    get requests() {
      if (!driver.on)
        throw new DiagnosticError(
          "HAMUR_E1332",
          diagnostic("HAMUR_E1332", { subject: "page.requests", problem: 'needs backend "chrome" or "cdp"' }),
        )
      return state.requests
    },
    async goto(path, options = {}) {
      open()
      const url = resolve("goto", path)
      await clearOnce(url)
      try {
        await within(driver.navigate(url), WAIT, () => `hamur/test: ${path} did not load within ${WAIT} ms`)
      } catch (error) {
        if (error instanceof Error && error.message.startsWith("hamur/test: ")) throw error
        throw new DiagnosticError(
          "HAMUR_E1335",
          diagnostic("HAMUR_E1335", { subject: path, problem: `did not load: ${message(error)}` }),
          {
            cause: error,
          },
        )
      }
      await arrive(path, options.wait ?? defaultWait)
    },
    back: () => step("back", "history.back()"),
    forward: () => step("forward", "history.forward()"),
    async reload() {
      open()
      const token = await stamp()
      await driver.reload()
      await left("reload", token)
      await arrive(new URL(await read<string>("location.href")).pathname, defaultWait)
    },
    async click(selector, options = {}) {
      open()
      await clickOn("click", selector, options.timeout ?? WAIT)
    },
    async type(selector, text) {
      open()
      await clickOn("type", selector, WAIT)
      await driver.insertText(text)
    },
    async press(key, options = {}) {
      open()
      await driver.press(key, options.modifiers ?? [])
    },
    async evaluate<T = unknown>(script: string | (() => T | Promise<T>)): Promise<T> {
      open()
      const expression = typeof script === "function" ? `(${String(script)})()` : script
      try {
        return (await driver.evaluate(expression)) as T
      } catch (error) {
        if (!(error instanceof PageError)) throw error
        throw new DiagnosticError(
          "HAMUR_E1335",
          diagnostic("HAMUR_E1335", {
            subject: `evaluate(${expression.slice(0, 80)})`,
            problem: `threw: ${error.message}`,
          }),
          { cause: error },
        )
      }
    },
    async waitFor(selector, options = {}) {
      open()
      await find("waitFor", selector, options.timeout ?? WAIT)
    },
    async text(selector) {
      open()
      const raw = await readElement("text", selector ?? `#${rootId()}`, "(node.innerText ?? node.textContent ?? '')")
      return raw
        .split("\n")
        .map((line) => line.trim())
        .filter(Boolean)
        .join("\n")
    },
    async html(selector) {
      open()
      if (selector === undefined) return read<string>("document.documentElement.outerHTML")
      return readElement("html", selector, "node.outerHTML")
    },
    problems(allow = () => false) {
      return messages
        .filter((entry) => PROBLEMS.has(entry.type) && !allow(entry))
        .map((entry) => `[${entry.type}] ${entry.text}`)
    },
    async screenshot(options = {}) {
      open()
      return driver.screenshot(options.format ?? "png", options.quality)
    },
    async close() {
      if (closed) return
      closed = true
      pages.delete(page)
      try {
        await driver.close()
      } finally {
        if (pages.size === 0 && !activeApp()) await closeChrome()
      }
    },
  }
  // `url` is synchronous, so each step reads `location.href` once it ended: neither backend reports a client navigation.
  const refresh = async () => {
    await collect()
    if (closed) return
    try {
      state.current = await within(read<string>("location.href"), 2_000, () => "late")
    } catch {}
  }
  for (const name of [
    "goto",
    "back",
    "forward",
    "reload",
    "click",
    "type",
    "press",
    "evaluate",
    "waitFor",
    "text",
    "html",
  ] as const) {
    const run = page[name] as unknown as (...args: unknown[]) => Promise<unknown>
    ;(page as unknown as Record<string, unknown>)[name] = async (...args: unknown[]) => {
      try {
        return await run(...args)
      } finally {
        await refresh()
      }
    }
  }
  pages.add(page)
  return { page, state }
}
