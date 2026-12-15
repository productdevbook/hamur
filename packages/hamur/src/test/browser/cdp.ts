import { DiagnosticError, diagnostic } from "../../shared/diagnostics/index.ts"
import { rmSync } from "node:fs"
import { mkdtemp, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { onInterrupt, startProcess } from "../processes.ts"
import { PageError, type Driver, type Modifier } from "./driver.ts"

type Params = Record<string, unknown>
type Listener = (params: any, sessionId: string | undefined) => void

interface Pending {
  resolve(value: any): void
  reject(error: Error): void
  method: string
}

interface Message {
  id?: number
  method?: string
  params?: unknown
  result?: unknown
  error?: { message: string; data?: string }
  sessionId?: string
}

export const COMMAND_TIMEOUT = 15_000

/** One WebSocket to the browser target; page sessions are flattened onto it (`sessionId` on every message). */
export class CDPConnection {
  private id = 0
  private pending = new Map<number, Pending>()
  private listeners = new Map<string, Set<Listener>>()
  private closed = false

  private constructor(private ws: WebSocket) {
    ws.addEventListener("message", (event: MessageEvent) => this.receive(JSON.parse(String(event.data)) as Message))
    ws.addEventListener("close", () => {
      this.closed = true
      for (const pending of this.pending.values())
        pending.reject(new Error(`CDP connection closed during ${pending.method}`))
      this.pending.clear()
    })
  }

  static async connect(url: string): Promise<CDPConnection> {
    const ws = new WebSocket(url)
    await new Promise<void>((resolve, reject) => {
      ws.addEventListener("open", () => resolve(), { once: true })
      ws.addEventListener("error", () => reject(new Error(`Cannot open ${url}`)), { once: true })
    })
    return new CDPConnection(ws)
  }

  private receive(message: Message): void {
    if (message.id !== undefined) {
      const pending = this.pending.get(message.id)
      if (!pending) return
      this.pending.delete(message.id)
      if (message.error)
        pending.reject(
          new Error(
            `${pending.method}: ${message.error.message}${message.error.data ? ` (${message.error.data})` : ""}`,
          ),
        )
      else pending.resolve(message.result)
      return
    }
    if (message.method)
      for (const listener of this.listeners.get(message.method) ?? []) listener(message.params, message.sessionId)
  }

  send<T = any>(method: string, params: Params = {}, sessionId?: string, timeout = COMMAND_TIMEOUT): Promise<T> {
    if (this.closed) return Promise.reject(new Error(`CDP connection closed before ${method}`))
    const id = ++this.id
    return new Promise<T>((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(id)
        reject(new Error(`${method} timed out after ${timeout} ms`))
      }, timeout)
      this.pending.set(id, {
        method,
        resolve: (value) => (clearTimeout(timer), resolve(value)),
        reject: (error) => (clearTimeout(timer), reject(error)),
      })
      this.ws.send(JSON.stringify({ id, method, params, ...(sessionId ? { sessionId } : {}) }))
    })
  }

  on(method: string, listener: Listener): () => void {
    let set = this.listeners.get(method)
    if (!set) this.listeners.set(method, (set = new Set()))
    const listeners = set
    listeners.add(listener)
    return () => void listeners.delete(listener)
  }

  /** Whether the WebSocket closed: the browser ended or the connection was closed. */
  isClosed(): boolean {
    return this.closed
  }

  close(): void {
    this.ws.close()
  }
}

/** A CDP session attached to one page target. */
export class CDPSession {
  constructor(
    readonly connection: CDPConnection,
    readonly sessionId: string,
    readonly targetId: string,
  ) {}

  send<T = any>(method: string, params: Params = {}, timeout?: number): Promise<T> {
    return this.connection.send<T>(method, params, this.sessionId, timeout)
  }

  on(method: string, listener: (params: any) => void): () => void {
    return this.connection.on(method, (params, sessionId) => {
      if (sessionId === this.sessionId) listener(params)
    })
  }
}

export interface Chrome {
  /** The browser's DevTools WebSocket URL. */
  url: string
  /** The process, which leads its own process group, and its profile folder. */
  pid: number
  profile: string
  connection: CDPConnection
  output(): string
  close(): Promise<void>
}

const sleep = (ms: number) => new Promise<void>((done) => setTimeout(done, ms))
const CLOSE_GRACE_MS = 2_000

/** Starts headless Chrome on a free debugging port and connects to the browser target from the `DevTools listening on` line. */
export async function launchChrome(executable: string, timeout = 20_000): Promise<Chrome> {
  const profile = await mkdtemp(join(tmpdir(), "hamur-chrome-"))
  const forgetProfile = onInterrupt(() => rmSync(profile, { recursive: true, force: true }))
  const child = startProcess(
    executable,
    [
      "--headless=new",
      "--remote-debugging-port=0",
      `--user-data-dir=${profile}`,
      "--no-first-run",
      "--no-default-browser-check",
      "--disable-gpu",
      "--disable-extensions",
      "--disable-background-networking",
      "--disable-component-update",
      "--disable-sync",
      "--mute-audio",
      // Every test page is a tab, and a tab behind another gets no animation frames to settle on.
      "--disable-renderer-backgrounding",
      "--disable-background-timer-throttling",
      "--disable-backgrounding-occluded-windows",
      // A static SPA opened from file:// loads its module scripts from file://, which Chrome refuses without it.
      "--allow-file-access-from-files",
      ...(process.platform === "linux" ? ["--no-sandbox", "--disable-dev-shm-usage"] : []),
      "about:blank",
    ],
    { cwd: profile, env: process.env },
  )
  const remove = async () => {
    await rm(profile, { recursive: true, force: true }).catch(() => {})
    forgetProfile()
  }
  let connection: CDPConnection
  let url: string | undefined
  try {
    const end = Date.now() + timeout
    while (!url) {
      url = /DevTools listening on (ws:\/\/\S+)/.exec(child.output())?.[1]
      if (url) break
      const code = child.exitCode()
      if (code !== null)
        throw new DiagnosticError(
          "HAMUR_E1334",
          diagnostic("HAMUR_E1334", {
            problem: `exited with ${code} before printing its DevTools URL`,
            output: child.output(),
          }),
        )
      if (Date.now() > end)
        throw new DiagnosticError(
          "HAMUR_E1334",
          diagnostic("HAMUR_E1334", {
            problem: `did not print its DevTools URL within ${timeout} ms`,
            output: child.output(),
          }),
        )
      await sleep(25)
    }
    connection = await CDPConnection.connect(url)
  } catch (error) {
    try {
      await child.stop()
    } finally {
      await remove()
    }
    throw error
  }
  return {
    url: url!,
    pid: child.pid!,
    profile,
    connection,
    output: () => child.output(),
    close: async () => {
      const closed = await connection.send("Browser.close", {}, undefined, 5_000).then(
        () => true,
        () => false,
      )
      connection.close()
      // A SIGTERM to the group while Chrome shuts down ends its children first, and Chrome then waits 5 s before it exits.
      if (closed) {
        let timer: ReturnType<typeof setTimeout> | undefined
        await Promise.race([child.exited, new Promise<void>((done) => (timer = setTimeout(done, CLOSE_GRACE_MS)))])
        clearTimeout(timer)
      }
      try {
        await child.stop()
      } finally {
        await remove()
      }
    },
  }
}

const MODIFIER_BITS: Record<Modifier, number> = { Alt: 1, Control: 2, Meta: 4, Shift: 8 }

const NAMED_KEYS: Record<string, { key: string; code: string; keyCode: number; text?: string }> = {
  Enter: { key: "Enter", code: "Enter", keyCode: 13, text: "\r" },
  Tab: { key: "Tab", code: "Tab", keyCode: 9 },
  Space: { key: " ", code: "Space", keyCode: 32, text: " " },
  Backspace: { key: "Backspace", code: "Backspace", keyCode: 8 },
  Delete: { key: "Delete", code: "Delete", keyCode: 46 },
  Escape: { key: "Escape", code: "Escape", keyCode: 27 },
  ArrowLeft: { key: "ArrowLeft", code: "ArrowLeft", keyCode: 37 },
  ArrowUp: { key: "ArrowUp", code: "ArrowUp", keyCode: 38 },
  ArrowRight: { key: "ArrowRight", code: "ArrowRight", keyCode: 39 },
  ArrowDown: { key: "ArrowDown", code: "ArrowDown", keyCode: 40 },
  Home: { key: "Home", code: "Home", keyCode: 36 },
  End: { key: "End", code: "End", keyCode: 35 },
  PageUp: { key: "PageUp", code: "PageUp", keyCode: 33 },
  PageDown: { key: "PageDown", code: "PageDown", keyCode: 34 },
}

/** The `Input.dispatchKeyEvent` fields of `key`: a named key of `Bun.WebView.VirtualKey` or a single character. */
export function keyEvent(
  key: string,
  modifiers: Modifier[],
): { key: string; code: string; windowsVirtualKeyCode: number; text?: string; modifiers: number } {
  const bits = modifiers.reduce((sum, modifier) => sum | MODIFIER_BITS[modifier], 0)
  const named = NAMED_KEYS[key]
  const chord = (bits & ~MODIFIER_BITS.Shift) !== 0
  if (named)
    return {
      key: named.key,
      code: named.code,
      windowsVirtualKeyCode: named.keyCode,
      ...(named.text && !chord ? { text: named.text } : {}),
      modifiers: bits,
    }
  const upper = key.toUpperCase()
  const code = /^[A-Z]$/.test(upper) ? `Key${upper}` : /^\d$/.test(key) ? `Digit${key}` : ""
  return { key, code, windowsVirtualKeyCode: upper.charCodeAt(0), ...(chord ? {} : { text: key }), modifiers: bits }
}

const BOX = (selector: string) => `(() => {
  const element = document.querySelector(${JSON.stringify(selector)});
  if (!element) return null;
  let rect = element.getBoundingClientRect();
  if (rect.top < 0 || rect.bottom > innerHeight || rect.left < 0 || rect.right > innerWidth) { element.scrollIntoView({ block: "center", inline: "center" }); rect = element.getBoundingClientRect(); }
  return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
})()`

/** A test page of `"cdp"`, in a browser context of its own. */
export async function openCdpPage(chrome: Chrome, width: number, height: number): Promise<Driver> {
  const { connection } = chrome
  const { browserContextId } = await connection.send<{ browserContextId: string }>("Target.createBrowserContext", {
    disposeOnDetach: true,
  })
  const dispose = () => connection.send("Target.disposeBrowserContext", { browserContextId }).catch(() => {})
  let session: CDPSession
  try {
    const { targetId } = await connection.send<{ targetId: string }>("Target.createTarget", {
      url: "about:blank",
      browserContextId,
    })
    const { sessionId } = await connection.send<{ sessionId: string }>("Target.attachToTarget", {
      targetId,
      flatten: true,
    })
    session = new CDPSession(connection, sessionId, targetId)
    await session.send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile: false })
  } catch (error) {
    await dispose()
    throw error
  }
  const offs: Array<() => void> = []
  const evaluate = async (expression: string): Promise<unknown> => {
    const result = await session.send("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true })
    if (result.exceptionDetails)
      throw new PageError(result.exceptionDetails.exception?.description ?? result.exceptionDetails.text)
    return result.result.value
  }
  const mouse = (type: string, x: number, y: number, buttons: number) =>
    session.send("Input.dispatchMouseEvent", { type, x, y, button: "left", buttons, clickCount: 1 })
  return {
    backend: "cdp",
    async navigate(url) {
      const loaded = new Promise<void>((resolve) => {
        const off = session.on("Page.loadEventFired", () => {
          off()
          resolve()
        })
        offs.push(off)
      })
      const result = await session.send("Page.navigate", { url })
      if (result.errorText)
        throw new DiagnosticError(
          "HAMUR_E1335",
          diagnostic("HAMUR_E1335", { subject: `${url}:`, problem: result.errorText }),
        )
      await loaded
    },
    evaluate,
    async click(selector) {
      const box = (await evaluate(BOX(selector))) as { x: number; y: number } | null
      if (!box)
        throw new DiagnosticError(
          "HAMUR_E1335",
          diagnostic("HAMUR_E1335", { subject: selector, problem: "left the document before the click" }),
        )
      await session.send("Input.dispatchMouseEvent", { type: "mouseMoved", x: box.x, y: box.y })
      await mouse("mousePressed", box.x, box.y, 1)
      await mouse("mouseReleased", box.x, box.y, 0)
    },
    async insertText(text) {
      await session.send("Input.insertText", { text })
    },
    async press(key, modifiers) {
      const event = keyEvent(key, modifiers)
      await session.send("Input.dispatchKeyEvent", {
        type: event.text === undefined ? "rawKeyDown" : "keyDown",
        ...event,
      })
      await session.send("Input.dispatchKeyEvent", { type: "keyUp", ...event, text: undefined })
    },
    async reload() {
      await session.send("Page.reload")
    },
    async screenshot(format, quality) {
      const { data } = await session.send<{ data: string }>("Page.captureScreenshot", {
        format,
        ...(quality === undefined ? {} : { quality }),
      })
      return new Blob([Uint8Array.from(atob(data), (char) => char.charCodeAt(0))], { type: `image/${format}` })
    },
    send: (method, params) => session.send(method, params),
    on(event, listener) {
      offs.push(session.on(event, listener))
    },
    async close() {
      for (const off of offs.splice(0)) off()
      await dispose()
    },
  }
}
