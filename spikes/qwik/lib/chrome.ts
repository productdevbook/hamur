import { mkdtemp, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { sleep } from "./bars.ts"

type Listener = (method: string, params: any) => void

export interface Tab {
  /** Every request URL since the tab opened, in order. */
  requests: string[]
  /** Console messages, exceptions, log entries, failed requests and HTTP errors. */
  problems: string[]
  /** Main-frame load events since the tab opened. */
  loads: number
  send<T = any>(method: string, params?: object): Promise<T>
  evaluate<T>(expression: string): Promise<T>
  goto(url: string): Promise<void>
  click(selector: string): Promise<void>
  /** Polls `expression` until it is truthy; false after `timeout` ms. */
  waitFor(expression: string, timeout?: number): Promise<boolean>
  /** Resolves true at the next load event, false after `timeout` ms. */
  nextLoad(timeout?: number): Promise<boolean>
}

export interface Browser {
  version: string
  tab(): Promise<Tab>
  close(): Promise<void>
}

const STARTUP_MS = 20_000

async function devtoolsUrl(stderr: ReadableStream<Uint8Array>): Promise<string> {
  const reader = stderr.getReader()
  const decoder = new TextDecoder()
  let text = ""
  const deadline = Date.now() + STARTUP_MS
  try {
    while (true) {
      const left = deadline - Date.now()
      if (left <= 0) break
      let timer: ReturnType<typeof setTimeout> | undefined
      const read = await Promise.race([
        reader.read(),
        new Promise<"timeout">((done) => (timer = setTimeout(() => done("timeout"), left))),
      ])
      clearTimeout(timer)
      if (read === "timeout" || read.done) break
      text += decoder.decode(read.value, { stream: true })
      const match = /DevTools listening on (ws:\/\/\S+)/.exec(text)
      if (match) return match[1]!
    }
  } finally {
    reader.releaseLock()
  }
  throw new Error(`Chrome did not print its DevTools URL within ${STARTUP_MS / 1000} s:\n${text}`)
}

export async function launch(): Promise<Browser> {
  const chromePath =
    process.env.CHROME_PATH ??
    ["/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser"].find((p) => Bun.file(p).size > 0)
  if (!chromePath) throw new Error("no Chrome found; set CHROME_PATH")

  const profile = await mkdtemp(join(tmpdir(), "qwik-spike-chrome-"))
  const chrome = Bun.spawn(
    [
      chromePath,
      "--headless=new",
      "--remote-debugging-port=0",
      `--user-data-dir=${profile}`,
      "--no-first-run",
      "--no-default-browser-check",
      "--disable-gpu",
      "--disable-dev-shm-usage",
      ...(process.getuid?.() === 0 ? ["--no-sandbox"] : []),
      "about:blank",
    ],
    { stdout: "ignore", stderr: "pipe" },
  )
  const stop = async () => {
    chrome.kill()
    await chrome.exited
    await rm(profile, { recursive: true, force: true })
  }

  let ws: WebSocket
  try {
    const wsUrl = await devtoolsUrl(chrome.stderr)
    ws = new WebSocket(wsUrl)
    await new Promise((done, fail) => {
      ws.onopen = done
      ws.onerror = () => fail(new Error(`cannot connect to ${wsUrl}`))
    })
  } catch (error) {
    await stop()
    throw error
  }

  let nextId = 0
  let closed: Error | undefined
  const pending = new Map<number, { resolve(v: any): void; reject(e: Error): void }>()
  const listeners: Listener[] = []
  ws.onmessage = (event) => {
    const message = JSON.parse(String(event.data))
    if (message.id !== undefined) {
      const waiter = pending.get(message.id)
      pending.delete(message.id)
      if (message.error) waiter?.reject(new Error(`${message.error.message}`))
      else waiter?.resolve(message.result)
    } else
      for (const listener of listeners) listener(message.method, { ...message.params, sessionId: message.sessionId })
  }
  ws.onclose = (event) => {
    closed = new Error(`the DevTools socket closed (code ${event.code})`)
    for (const waiter of pending.values()) waiter.reject(closed)
    pending.clear()
  }
  const send = <T = any>(method: string, params: object = {}, sessionId?: string) =>
    new Promise<T>((resolve, reject) => {
      if (closed) return reject(closed)
      const id = ++nextId
      pending.set(id, { resolve, reject })
      ws.send(JSON.stringify({ id, method, params, ...(sessionId ? { sessionId } : {}) }))
    })

  const version = (await send("Browser.getVersion")).product as string

  async function tab(): Promise<Tab> {
    const { targetId } = await send("Target.createTarget", { url: "about:blank" })
    const sessionId = (await send("Target.attachToTarget", { targetId, flatten: true })).sessionId as string
    const own = <T = any>(method: string, params: object = {}) => send<T>(method, params, sessionId)
    const loadWaiters: Array<() => void> = []
    const t: Tab = {
      requests: [],
      problems: [],
      loads: 0,
      send: own,
      async evaluate<T>(expression: string): Promise<T> {
        const result = await own("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true })
        if (result.exceptionDetails)
          throw new Error(
            `evaluate ${expression}: ${result.exceptionDetails.exception?.description ?? result.exceptionDetails.text}`,
          )
        return result.result.value
      },
      async goto(url: string) {
        const loaded = t.nextLoad(15_000)
        await own("Page.navigate", { url })
        if (!(await loaded)) throw new Error(`${url} did not load within 15 s`)
      },
      async click(selector: string) {
        const box = await t.evaluate<{ x: number; y: number } | null>(
          `(() => { const e = document.querySelector(${JSON.stringify(selector)}); if (!e) return null; const r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 } })()`,
        )
        if (!box) throw new Error(`no element ${selector}`)
        await own("Input.dispatchMouseEvent", {
          type: "mousePressed",
          x: box.x,
          y: box.y,
          button: "left",
          clickCount: 1,
        })
        await own("Input.dispatchMouseEvent", {
          type: "mouseReleased",
          x: box.x,
          y: box.y,
          button: "left",
          clickCount: 1,
        })
      },
      async waitFor(expression: string, timeout = 5000) {
        const end = Date.now() + timeout
        while (Date.now() < end) {
          if (await t.evaluate<boolean>(`!!(${expression})`)) return true
          await sleep(25)
        }
        return false
      },
      nextLoad(timeout = 10_000) {
        return new Promise<boolean>((done) => {
          const timer = setTimeout(() => done(false), timeout)
          loadWaiters.push(() => {
            clearTimeout(timer)
            done(true)
          })
        })
      },
    }
    listeners.push((method, params) => {
      if (params.sessionId !== sessionId) return
      if (method === "Network.requestWillBeSent") t.requests.push(params.request.url)
      else if (method === "Network.responseReceived" && params.response.status >= 400)
        t.problems.push(`HTTP ${params.response.status} ${params.response.url}`)
      else if (method === "Network.loadingFailed" && !params.canceled)
        t.problems.push(`failed request: ${params.errorText}`)
      else if (method === "Runtime.consoleAPICalled")
        t.problems.push(`console.${params.type}: ${params.args.map((a: any) => a.value ?? a.description).join(" ")}`)
      else if (method === "Runtime.exceptionThrown")
        t.problems.push(`exception: ${params.exceptionDetails.exception?.description ?? params.exceptionDetails.text}`)
      else if (method === "Log.entryAdded") t.problems.push(`log ${params.entry.level}: ${params.entry.text}`)
      else if (method === "Page.loadEventFired") {
        t.loads++
        for (const waiter of loadWaiters.splice(0)) waiter()
      }
    })
    await own("Network.enable")
    await own("Network.setCacheDisabled", { cacheDisabled: false })
    await own("Runtime.enable")
    await own("Log.enable")
    await own("Page.enable")
    return t
  }

  return {
    version,
    tab,
    async close() {
      ws.close()
      await stop()
    },
  }
}
