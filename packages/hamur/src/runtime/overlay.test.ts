import { afterEach, expect, spyOn, test } from "bun:test"
import { OVERLAY_HOOK_SCRIPT } from "../dev/overlay.ts"
import { DEV_TICK_FILE, devTickKey } from "./hot-updates.ts"
import { WORKER_HOOK } from "../dev/web-workers.ts"
import { diagnostic } from "../shared/diagnostics/index.ts"
import {
  OVERLAY_ENDPOINT,
  OVERLAY_HOOK,
  OVERLAY_ID,
  bindEditorLinks,
  diagnosticCodeOf,
  followUpdates,
  hydrationMarkup,
  installOverlay,
  linkedSource,
  markedDifference,
  openInEditorEndpoint,
  overlayMarkup,
  serverLog,
  type OverlayHook,
} from "./overlay.ts"

const saved = { fetch: globalThis.fetch, document: Object.getOwnPropertyDescriptor(globalThis, "document") }
const cleanups: (() => void)[] = []

afterEach(() => {
  for (const cleanup of cleanups.splice(0)) cleanup()
  globalThis.fetch = saved.fetch
  if (saved.document) Object.defineProperty(globalThis, "document", saved.document)
  else delete (globalThis as Record<string, unknown>).document
  delete (globalThis as Record<string, unknown>)[OVERLAY_HOOK]
})

/** Runs the hook script against `target` as its `window`, the way the page's inline script runs before Bun's client. */
function runHookScript(target: EventTarget): OverlayHook {
  const body = OVERLAY_HOOK_SCRIPT.replace(/^<script>/, "").replace(/<\/script>$/, "")
  const scope: Record<string, unknown> = {}
  new Function("globalThis", "addEventListener", body)(scope, target.addEventListener.bind(target))
  ;(globalThis as Record<string, unknown>)[OVERLAY_HOOK] = scope[OVERLAY_HOOK]
  return scope[OVERLAY_HOOK] as OverlayHook
}

function fakeDocument(): string[] {
  const shown: string[] = []
  const holder = {
    innerHTML: "",
    get firstElementChild() {
      return { querySelector: () => null, html: holder.innerHTML }
    },
  }
  Object.defineProperty(globalThis, "document", {
    configurable: true,
    value: {
      createElement: () => holder,
      getElementById: () => null,
      querySelector: () => null,
      body: { append: (node: { html: string }) => shown.push(node.html) },
    },
  })
  return shown
}

test("runtime errors reach only the hamur overlay: Bun's HMR listeners, registered after the hook script, never see them", async () => {
  const window = new EventTarget()
  const hook = runHookScript(window)
  const bun: string[] = []
  window.addEventListener("error", () => bun.push("error"))
  window.addEventListener("unhandledrejection", () => bun.push("unhandledrejection"))

  const early = new Error("before install")
  window.dispatchEvent(new ErrorEvent("error", { error: early, message: early.message }))
  expect(hook.errors).toEqual([early])
  expect(hook.failed).toBe(true)

  const shown = fakeDocument()
  const posted: { url: string; body: { message: string } }[] = []
  globalThis.fetch = (async (url: string, init: RequestInit) => {
    posted.push({ url, body: JSON.parse(String(init.body)) })
    return Response.json({ message: "Error: crash", stack: "Error: crash\n    at onClick (/app/pages/clicky.tsx:1:9)" })
  }) as typeof fetch
  cleanups.push(installOverlay())

  const rejection = Object.assign(new Event("unhandledrejection"), { reason: new Error("crash") })
  window.dispatchEvent(rejection)
  await Bun.sleep(0)

  expect(bun).toEqual([])
  expect(hook.errors).toEqual([])
  expect(posted.map(({ url, body }) => [url, body.message])).toEqual([
    [OVERLAY_ENDPOINT, "Error: before install"],
    [OVERLAY_ENDPOINT, "Error: crash"],
  ])
  expect(shown.at(-1)).toContain(`id="${OVERLAY_ID}"`)
  expect(shown.at(-1)).toContain("/app/pages/clicky.tsx:1:9")
})

test("an uncaught error and an unhandled rejection in a dev worker reach the page on hamur:overlay and open the overlay", async () => {
  const worker = new EventTarget()
  new Function("addEventListener", WORKER_HOOK)(worker.addEventListener.bind(worker))
  const shown = fakeDocument()
  const posted: { message: string; stack: string }[] = []
  globalThis.fetch = (async (_url: string, init: RequestInit) => {
    posted.push(JSON.parse(String(init.body)))
    return Response.json({
      message: "Error: worker boom",
      file: "/app/workers/w.ts",
      line: 3,
      stack: "Error: worker boom",
    })
  }) as typeof fetch
  ;(globalThis as Record<string, unknown>)[OVERLAY_HOOK] = { errors: [], failed: false } satisfies OverlayHook
  cleanups.push(installOverlay())

  const error = new Error("worker boom")
  error.stack = "Error: worker boom\n    at http://localhost:3000/_hamur/worker/0123abcd.js:7:9"
  worker.dispatchEvent(new ErrorEvent("error", { error, message: error.message }))
  await Bun.sleep(50)
  worker.dispatchEvent(Object.assign(new Event("unhandledrejection"), { reason: "plain" }))
  await Bun.sleep(50)

  expect(posted.map(({ message }) => message)).toEqual(["Error: worker boom", "Error: plain"])
  expect(posted[0]!.stack).toContain("/_hamur/worker/0123abcd.js:7:9")
  expect(shown[0]).toContain("/app/workers/w.ts:3")
})

test("a worker error event without an error object posts a stack frame built from filename, lineno and colno", async () => {
  const worker = new EventTarget()
  new Function("addEventListener", WORKER_HOOK)(worker.addEventListener.bind(worker))
  const channel = new BroadcastChannel("hamur:overlay")
  const received = new Promise<{ message: string; stack: string }>(
    (done) => (channel.onmessage = ({ data }) => done(data)),
  )
  worker.dispatchEvent(
    new ErrorEvent("error", {
      message: "Uncaught Error: boom",
      filename: "http://localhost:3000/_hamur/worker/0123abcd.js",
      lineno: 7,
      colno: 9,
    }),
  )
  const data = await received
  channel.close()
  expect(data.message).toBe("Error: boom")
  expect(data.stack).toBe("Error: boom\n    at http://localhost:3000/_hamur/worker/0123abcd.js:7:9")
})

test("the error event a worker's failure raises on the page is swallowed, not reported a second time", () => {
  const window = new EventTarget()
  const hook = runHookScript(window)
  const bun: string[] = []
  window.addEventListener("error", () => bun.push("error"))
  window.dispatchEvent(
    new ErrorEvent("error", {
      message: "Uncaught Error: boom",
      filename: "http://localhost:3000/_hamur/worker/0123abcd.js",
      lineno: 2,
      colno: 9,
    }),
  )
  expect(hook.errors).toEqual([])
  expect(hook.failed).toBe(false)
  expect(bun).toEqual([])
})

test("the server log of a request refused by the dev data route rule is no log at all, not the refusal's text", async () => {
  globalThis.fetch = (async () =>
    new Response("/_hamur/logs needs the dev token on this device", { status: 403 })) as unknown as typeof fetch
  expect(await serverLog("abc")).toBeUndefined()
  const record = { level: "info", time: 0, msg: "GET / 200", bindings: { reqId: "abc" } }
  globalThis.fetch = (async () => new Response(`data: ${JSON.stringify(record)}\n\n`)) as unknown as typeof fetch
  expect(await serverLog("abc")).toHaveLength(1)
})

test("with the open-in-editor route the overlay's file and every app stack frame are links; without it nothing is", () => {
  const info = {
    message: "Error: boom",
    file: "/app/app/pages/a.tsx",
    line: 4,
    column: 2,
    stack:
      "Error: boom\n    at A (/app/app/pages/a.tsx:4:2)\n    at b@file:///app/app/b%20c.ts:7:1\n    at http://localhost:3000/_bun/client/x.js:1:2",
  }
  const html = overlayMarkup({ ...info, editor: openInEditorEndpoint("/base/") })
  expect(html).toContain(`data-hamur-editor="/base/_hamur/open-in-editor"`)
  expect(html).toContain(
    `<p class="hamur-file"><a href="#" data-hamur-file="/app/app/pages/a.tsx" data-hamur-line="4" data-hamur-column="2">/app/app/pages/a.tsx:4:2</a></p>`,
  )
  expect(html).toContain(
    `(<a href="#" data-hamur-file="/app/app/pages/a.tsx" data-hamur-line="4" data-hamur-column="2">/app/app/pages/a.tsx:4:2</a>)`,
  )
  expect(html).toContain(
    `b@<a href="#" data-hamur-file="/app/app/b c.ts" data-hamur-line="7" data-hamur-column="1">file:///app/app/b%20c.ts:7:1</a>`,
  )
  expect(html).toContain("at http://localhost:3000/_bun/client/x.js:1:2")
  expect(overlayMarkup(info)).not.toContain("<a ")
  expect(linkedSource(`<x> (/a/"b".ts:1:1)`)).toBe(
    `&lt;x&gt; (<a href="#" data-hamur-file="/a/&quot;b&quot;.ts" data-hamur-line="1" data-hamur-column="1">/a/&quot;b&quot;.ts:1:1</a>)`,
  )
  expect(openInEditorEndpoint("/")).toBe("/_hamur/open-in-editor")
})

test("a refused open-in-editor call is logged with the route's answer, not dropped", async () => {
  const posted: Array<{ url: string; body: unknown }> = []
  globalThis.fetch = (async (url: string, init: RequestInit) => {
    posted.push({ url, body: JSON.parse(String(init.body)) })
    return new Response("No editor found; set HAMUR_EDITOR", { status: 501 })
  }) as typeof fetch
  const warn = spyOn(console, "warn").mockImplementation(() => {})
  try {
    const attributes: Record<string, string> = {
      "data-hamur-file": "/app/a.ts",
      "data-hamur-line": "3",
      "data-hamur-column": "7",
    }
    const overlay = Object.assign(new EventTarget(), {
      closest: () => ({ getAttribute: (name: string) => attributes[name] ?? null }),
    })
    bindEditorLinks(overlay as unknown as Element, "/_hamur/open-in-editor")
    overlay.dispatchEvent(new Event("click", { cancelable: true }))
    await Bun.sleep(10)
    expect(posted).toEqual([{ url: "/_hamur/open-in-editor", body: { file: "/app/a.ts", line: 3, column: 7 } }])
    expect(warn.mock.calls).toEqual([["[hamur] open-in-editor: No editor found; set HAMUR_EDITOR"]])
  } finally {
    warn.mockRestore()
  }
})

test("markedDifference escapes the markup and marks what differs between the common start and end", () => {
  expect(markedDifference("<p>123</p>", "<p>145</p>")).toBe("&lt;p&gt;1<mark>23</mark>&lt;/p&gt;")
  expect(markedDifference("<b>same</b>", "<b>same</b>")).toBe("&lt;b&gt;same&lt;/b&gt;<mark></mark>")
  expect(markedDifference("ab", "abc")).toBe("ab<mark></mark>")
})

test("hydrationMarkup escapes every field and links the component file to the editor", () => {
  const report = {
    component: "<Clock>",
    path: "#__hamur > p",
    route: "a&b",
    server: "<p>1</p>",
    client: "<p>2<img src=x onerror=alert(1)></p>",
    file: "app/pages/<x>.tsx:3:5",
  }
  const html = hydrationMarkup(report, "/_hamur/open-in-editor")
  expect(html).toContain("<h2>Hydration mismatch in &lt;Clock&gt;</h2>")
  expect(html).toContain("<p>#__hamur &gt; p · route a&amp;b</p>")
  expect(html).toContain(`data-hamur-file="app/pages/&lt;x&gt;.tsx" data-hamur-line="3" data-hamur-column="5"`)
  expect(html).not.toContain("<img")
  expect(html).not.toContain("<p>2")
  expect(hydrationMarkup({ ...report, file: undefined }, undefined)).not.toContain("data-hamur-hydration-file")
  expect(hydrationMarkup(report, undefined)).toContain("<p data-hamur-hydration-file>app/pages/&lt;x&gt;.tsx:3:5</p>")
})

test("the overlay links the code's page above the message, which it shows without the code and its link", () => {
  const html = overlayMarkup({
    message: `ConfigError: hamur.config.ts: ${diagnostic("HAMUR_E0001", "Several Hamur adapters found")}`,
    code: "HAMUR_E0001",
  })
  expect(html).toContain(
    `<p class="hamur-code"><a href="https://server.hamur.dev/errors/HAMUR_E0001" target="_blank" rel="noopener">HAMUR_E0001</a></p><h2>ConfigError: hamur.config.ts: Several Hamur adapters found</h2>`,
  )
  expect(overlayMarkup({ message: "HamurError: blocked", code: "HAMUR_E3015" })).toContain(
    "<h2>HamurError: blocked</h2>",
  )
  expect(overlayMarkup({ message: "Error: boom" })).not.toContain('hamur-code"')
})

test("a message with a source frame loses its link from the heading and keeps the frame", () => {
  const frame = '1 | import x from "./x.ts"\n  |          ^'
  const html = overlayMarkup({
    message: `app/a.ts:1:10: HAMUR_E1371 not allowed; see https://server.hamur.dev/errors/HAMUR_E1371\n${frame}`,
    code: "HAMUR_E1371",
  })
  expect(html).not.toContain("; see")
  expect(html).toContain("app/a.ts:1:10: not allowed\n1 | import x")
})

test("diagnosticCodeOf reads a code of the diagnostic form from the thrown value, else from its cause", () => {
  expect(diagnosticCodeOf(Object.assign(new Error("x"), { code: "HAMUR_E3015" }))).toBe("HAMUR_E3015")
  expect(diagnosticCodeOf(new Error("x", { cause: Object.assign(new Error("y"), { code: "HAMUR_W1201" }) }))).toBe(
    "HAMUR_W1201",
  )
  expect(diagnosticCodeOf(Object.assign(new Error("x"), { code: "ENOENT" }))).toBeUndefined()
  expect(diagnosticCodeOf("HAMUR_E3015")).toBeUndefined()
})

function followed(hook: OverlayHook) {
  const bun = Symbol.for("bun:hmr")
  const scope = globalThis as unknown as Record<symbol, unknown>
  const original = Object.getOwnPropertyDescriptor(scope, bun)
  const log: string[] = []
  const calls: unknown[] = []
  let updates: ReturnType<typeof followUpdates>
  const bunUpdate = function (this: unknown) {
    calls.push(this)
    updates.before()
    updates.after()
  }
  const tickId = `.hamur/dev/virtual/${DEV_TICK_FILE}`
  cleanups.push(() => {
    if (original) Object.defineProperty(scope, bun, original)
    else delete scope[bun]
  })
  return {
    log,
    calls,
    tickId,
    bunUpdate,
    scope,
    install(define: boolean) {
      if (define) scope[bun] = bunUpdate
      updates = followUpdates(
        hook,
        () => log.push("reload"),
        () => log.push("close"),
      )
      return updates
    },
    send(modules: Record<string, string>) {
      ;(scope[bun] as (modules: object) => void)(
        Object.fromEntries(
          Object.entries(modules).map(([id, code]) => [
            id,
            [id === tickId ? `(hmr) => { globalThis[${JSON.stringify(devTickKey())}] = true }` : code],
          ]),
        ),
      )
    },
  }
}

test("the tick module, found by its own id, and the second event of one save change nothing; an app file named like the tick does", () => {
  const hook: OverlayHook = { errors: [], failed: false }
  const run = followed(hook)
  run.install(true)
  run.send({ "app/pages/index.tsx": "a" })
  expect(run.log).toEqual(["close"])

  hook.failed = true
  run.log.length = 0
  run.send({ [run.tickId]: "t" })
  run.send({ "app/pages/index.tsx": "a" })
  run.send({ "app/pages/index.tsx": "a", [run.tickId]: "t" })
  expect(run.log).toEqual([])

  run.send({ "app/pages/index.tsx": "b" })
  expect(run.log).toEqual(["reload", "close"])

  run.log.length = 0
  run.send({ "app/lib/__tick.ts": "x" })
  expect(run.log).toEqual(["reload", "close"])

  run.log.length = 0
  run.send({ [run.tickId]: "t", "app/pages/index.tsx": "b", "app/pages/other.tsx": "c" })
  expect(run.log).toEqual(["reload", "close"])
  expect(run.calls.every((self) => self === globalThis)).toBe(true)
})

test("saving the same code again after the first update has settled reloads the page after an error", () => {
  const hook: OverlayHook = { errors: [], failed: false }
  const run = followed(hook)
  run.install(true)
  const now = spyOn(performance, "now")
  now.mockReturnValue(1000)
  run.send({ "app/pages/index.tsx": "a" })
  hook.failed = true
  run.log.length = 0
  now.mockReturnValue(1010)
  run.send({ "app/pages/index.tsx": "a" })
  expect(run.log).toEqual([])
  now.mockReturnValue(5000)
  run.send({ "app/pages/index.tsx": "a" })
  expect(run.log).toEqual(["reload", "close"])
  now.mockRestore()
})

test("an update that did not pass through the wrapper still reloads after an error, and stop gives Bun's function back", () => {
  const hook: OverlayHook = { errors: [], failed: true }
  const run = followed(hook)
  const updates = run.install(true)
  updates.before()
  expect(run.log).toEqual(["reload"])
  expect(run.scope[Symbol.for("bun:hmr")]).not.toBe(run.bunUpdate)
  updates.stop()
  expect(run.scope[Symbol.for("bun:hmr")]).toBe(run.bunUpdate)
})

test("a Bun update function defined after the overlay is installed is wrapped when Bun defines it", () => {
  const hook: OverlayHook = { errors: [], failed: false }
  const run = followed(hook)
  const updates = run.install(false)
  run.scope[Symbol.for("bun:hmr")] = run.bunUpdate
  run.send({ "app/pages/index.tsx": "a" })
  hook.failed = true
  run.log.length = 0
  run.send({ "app/pages/index.tsx": "a" })
  expect(run.log).toEqual([])
  run.send({ "app/pages/index.tsx": "b" })
  expect(run.log).toEqual(["reload", "close"])
  updates.stop()
  expect(run.scope[Symbol.for("bun:hmr")]).toBe(run.bunUpdate)
})
