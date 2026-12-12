import { logLine, type WireLogRecord } from "../log/wire.ts"
import { logClient } from "../app/client-log.ts"
import { appGlobal } from "../shared/app-id.ts"
import { diagnosticURL } from "../shared/diagnostic-link.ts"
import type { DiagnosticCode } from "../shared/diagnostics.ts"
import { escapeHtml } from "../shared/escape.ts"
import { trustedHTML } from "../app/trusted.ts"
import type { HydrationMismatch } from "../shared/hydration.ts"

/** What the dev error overlay shows. */
export interface OverlayInfo {
  message: string
  /** The thrown value's diagnostic code; the overlay links its page. */
  code?: string
  /** Absolute file path of the first app frame. */
  file?: string
  line?: number
  column?: number
  /** Five lines around `line`, numbered, the failing one marked. */
  frame?: string
  stack?: string
  /** The build warnings of this dev session, once each; the section is left out when empty. */
  build?: string[]
  /** The failing request's log lines, oldest first; the section is left out when empty. */
  log?: string[]
  /** The open-in-editor route, `baseURL` included; with it the file and each stack frame are links. */
  editor?: string
}

export const OVERLAY_ID = appGlobal("_overlay")
export const OVERLAY_ENDPOINT = "/_hamur/overlay"
/** The channel a dev worker reports its uncaught errors on, as `{ message, stack }`. */
export const OVERLAY_CHANNEL = "hamur:overlay"
export const LOGS_ENDPOINT = "/_hamur/logs"
/** Below `app.baseURL`. */
export const OPEN_IN_EDITOR_PATH = "/_hamur/open-in-editor"

export const openInEditorEndpoint = (baseURL: string): string => `${baseURL.replace(/\/+$/, "")}${OPEN_IN_EDITOR_PATH}`
/** The dev document's `<meta name>` that holds its request id. */
export const REQUEST_ID_META = "hamur-request-id"
/** Global set by the dev hook script (`OVERLAY_HOOK_SCRIPT`) that runs before Bun's HMR client. */
export const OVERLAY_HOOK = "__hamurOverlayHook"

/** Runtime errors the hook took from `window` before Bun's HMR client could see them. */
export interface OverlayHook {
  errors: unknown[]
  failed: boolean
  report?(error: unknown): void
}

const STYLE = `#${OVERLAY_ID}{position:fixed;inset:0;z-index:2147483647;background:rgba(10,10,12,.86);color:#eee;font:14px/1.5 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;overflow:auto;padding:32px 16px}
#${OVERLAY_ID} .hamur-box{max-width:960px;margin:0 auto;background:#18181b;border-top:4px solid #ef4444;border-radius:6px;padding:20px 24px}
#${OVERLAY_ID} h2{margin:0 0 8px;font-size:18px;color:#fca5a5;white-space:pre-wrap;word-break:break-word}
#${OVERLAY_ID} .hamur-file{color:#93c5fd;margin:0 0 12px}
#${OVERLAY_ID} .hamur-code{margin:0 0 4px}
#${OVERLAY_ID} .hamur-code a{color:#93c5fd}
#${OVERLAY_ID} a[data-hamur-file]{color:#93c5fd;text-decoration:underline;cursor:pointer}
#${OVERLAY_ID} pre{margin:0 0 12px;padding:12px;background:#0b0b0d;border-radius:4px;overflow:auto;white-space:pre}
#${OVERLAY_ID} details{color:#a1a1aa}
#${OVERLAY_ID} button{float:right;font:inherit;background:#3f3f46;color:#fff;border:0;border-radius:4px;padding:4px 12px;cursor:pointer}`

/** An absolute path or `file://` URL with its line and column, as a stack frame or a mapped location writes it. */
const SOURCE_LOCATION = /(?<=^|[\s(@])((?:file:\/\/)?\/[^\s():]+):(\d+):(\d+)/g

const sourceLink = (file: string, line: number, column: number, text: string): string =>
  `<a href="#" data-hamur-file="${escapeHtml(file)}" data-hamur-line="${line}" data-hamur-column="${column}">${escapeHtml(text)}</a>`

function fromFileUrl(location: string): string {
  if (!location.startsWith("file://")) return location
  try {
    return decodeURIComponent(location.slice("file://".length))
  } catch {
    return location.slice("file://".length)
  }
}

/** `text` escaped, each source location in it a link to the editor. */
export function linkedSource(text: string): string {
  let html = ""
  let last = 0
  for (const match of text.matchAll(SOURCE_LOCATION)) {
    html += escapeHtml(text.slice(last, match.index))
    html += sourceLink(fromFileUrl(match[1]!), Number(match[2]), Number(match[3]), match[0])
    last = match.index + match[0].length
  }
  return html + escapeHtml(text.slice(last))
}

const DIAGNOSTIC_CODE = /^HAMUR_[EW]\d{4}$/

/** The diagnostic code of a thrown value, else of its cause; `undefined` when neither has one. */
export function diagnosticCodeOf(error: unknown): string | undefined {
  for (const value of [error, error instanceof Error ? error.cause : undefined]) {
    const code = typeof value === "object" && value !== null ? (value as { code?: unknown }).code : undefined
    if (typeof code === "string" && DIAGNOSTIC_CODE.test(code)) return code
  }
  return undefined
}

/** `message` without the leading `<code> ` and the trailing `; see <url>` that `diagnostic()` wrote around its text. */
export function withoutDiagnostic(message: string, code: string): string {
  return message.replace(`${code} `, "").replace(new RegExp(`; see \\S+/errors/${code}$`), "")
}

export function overlayMarkup(info: OverlayInfo): string {
  const where = info.file
    ? `${info.file}${info.line ? `:${info.line}${info.column ? `:${info.column}` : ""}` : ""}`
    : ""
  const linked = info.editor !== undefined
  return [
    `<div id="${OVERLAY_ID}" role="alertdialog" aria-label="Error"${linked ? ` data-hamur-editor="${escapeHtml(info.editor!)}"` : ""}><style>${STYLE}</style><div class="hamur-box">`,
    `<button type="button" data-hamur-overlay-close>Dismiss</button>`,
    info.code
      ? `<p class="hamur-code"><a href="${escapeHtml(diagnosticURL(info.code as DiagnosticCode))}" target="_blank" rel="noopener">${escapeHtml(info.code)}</a></p>`
      : "",
    `<h2>${escapeHtml(info.code ? withoutDiagnostic(info.message, info.code) : info.message)}</h2>`,
    where
      ? `<p class="hamur-file">${linked && info.file ? sourceLink(info.file, info.line ?? 1, info.column ?? 1, where) : escapeHtml(where)}</p>`
      : "",
    info.frame ? `<pre>${escapeHtml(info.frame)}</pre>` : "",
    info.stack
      ? `<details><summary>Stack</summary><pre>${linked ? linkedSource(info.stack) : escapeHtml(info.stack)}</pre></details>`
      : "",
    info.build?.length
      ? `<details open data-hamur-overlay-build><summary>Build</summary><pre>${escapeHtml(info.build.join("\n"))}</pre></details>`
      : "",
    info.log?.length
      ? `<details open data-hamur-overlay-log><summary>Log</summary><pre>${escapeHtml(info.log.join("\n"))}</pre></details>`
      : "",
    `</div></div>`,
  ].join("")
}

/** A click on a source link of `overlay` posts it to `editor`, the open-in-editor route. */
export function bindEditorLinks(overlay: Element, editor: string): void {
  overlay.addEventListener("click", (event) => {
    const link = (event.target as Element | null)?.closest?.("a[data-hamur-file]")
    if (!link) return
    event.preventDefault()
    const body = JSON.stringify({
      file: link.getAttribute("data-hamur-file"),
      line: Number(link.getAttribute("data-hamur-line")),
      column: Number(link.getAttribute("data-hamur-column")),
    })
    void fetch(editor, { method: "POST", headers: { "content-type": "application/json" }, body })
      .then(async (response) => {
        if (!response.ok) logClient("warn", `[hamur] open-in-editor: ${await response.text()}`)
      })
      .catch(() => undefined)
  })
}

let editorEndpoint: string | undefined

function close(): void {
  document.getElementById(OVERLAY_ID)?.remove()
}

/** The server log records of one request; `undefined` when the runner refuses them (a device without the dev token). */
export async function serverRecords(id: string): Promise<WireLogRecord[] | undefined> {
  const response = await fetch(`${LOGS_ENDPOINT}?reqId=${encodeURIComponent(id)}&once=1`)
  if (!response.ok) {
    await response.body?.cancel()
    return undefined
  }
  const text = await response.text()
  return text
    .split("\n")
    .filter((line) => line.startsWith("data: "))
    .map((line) => JSON.parse(line.slice(6)) as WireLogRecord)
}

/** The server log lines of one request; `undefined` when the runner refuses them (a device without the dev token). */
export async function serverLog(id: string): Promise<string[] | undefined> {
  return (await serverRecords(id))?.map(logLine)
}

function serverLogPanel(id: string): HTMLElement {
  const panel = document.createElement("details")
  panel.setAttribute("data-hamur-server-log", "")
  const summary = document.createElement("summary")
  summary.textContent = "Server log"
  const lines = document.createElement("pre")
  panel.append(summary, lines)
  panel.addEventListener("toggle", async () => {
    if (!panel.open || lines.textContent) return
    try {
      const logged = await serverLog(id)
      if (logged === undefined) return void panel.remove()
      lines.textContent = logged.join("\n") || "The request logged nothing."
    } catch {
      lines.textContent = "The server log could not be read."
    }
  })
  return panel
}

function show(info: OverlayInfo): void {
  close()
  const holder = document.createElement("div")
  holder.innerHTML = trustedHTML(
    overlayMarkup(editorEndpoint === undefined ? info : { ...info, editor: editorEndpoint }),
  ) as string
  const overlay = holder.firstElementChild!
  overlay.querySelector("[data-hamur-overlay-close]")?.addEventListener("click", close)
  if (editorEndpoint !== undefined) bindEditorLinks(overlay, editorEndpoint)
  const id = document.querySelector(`meta[name="${REQUEST_ID_META}"]`)?.getAttribute("content")
  if (id) overlay.querySelector(".hamur-box")?.append(serverLogPanel(id))
  document.body.append(overlay)
}

/** The startup error page: the overlay for an error the runner pushes over the reload channel. */
export function showOverlay(info: OverlayInfo): void {
  show(info)
}

export const HYDRATION_PANEL_ID = appGlobal("_hydration_panel")

const HYDRATION_STYLE = `#${HYDRATION_PANEL_ID}{position:fixed;left:16px;right:16px;bottom:16px;z-index:2147483646;max-height:50vh;overflow:auto;background:#18181b;color:#eee;font:13px/1.5 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;border-top:4px solid #f59e0b;border-radius:6px;padding:12px 16px;box-shadow:0 8px 32px rgba(0,0,0,.5)}
#${HYDRATION_PANEL_ID} h2{margin:0 0 4px;font-size:15px;color:#fcd34d;word-break:break-word}
#${HYDRATION_PANEL_ID} p{margin:0 0 8px;color:#a1a1aa;word-break:break-all}
#${HYDRATION_PANEL_ID} a[data-hamur-file]{color:#93c5fd;text-decoration:underline;cursor:pointer}
#${HYDRATION_PANEL_ID} .hamur-sides{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:12px}
#${HYDRATION_PANEL_ID} h3{margin:0 0 4px;font-size:12px;color:#a1a1aa;font-weight:normal}
#${HYDRATION_PANEL_ID} pre{margin:0;padding:8px;background:#0b0b0d;border-radius:4px;overflow:auto;white-space:pre-wrap;word-break:break-all}
#${HYDRATION_PANEL_ID} mark{background:#b45309;color:#fff}
#${HYDRATION_PANEL_ID} button{float:right;font:inherit;background:#3f3f46;color:#fff;border:0;border-radius:4px;padding:2px 10px;cursor:pointer}
@media (max-width:640px){#${HYDRATION_PANEL_ID} .hamur-sides{grid-template-columns:1fr}}`

/** `text` escaped, the part that differs from `other` (after the common start and end) in a `<mark>`. */
export function markedDifference(text: string, other: string): string {
  let start = 0
  while (start < text.length && start < other.length && text[start] === other[start]) start++
  let end = 0
  while (
    end < text.length - start &&
    end < other.length - start &&
    text[text.length - 1 - end] === other[other.length - 1 - end]
  )
    end++
  return `${escapeHtml(text.slice(0, start))}<mark>${escapeHtml(text.slice(start, text.length - end))}</mark>${escapeHtml(text.slice(text.length - end))}`
}

/** One report of the hydration panel: the component, the node's path and route, the component file, and the two markups side by side. */
export function hydrationMarkup(report: HydrationMismatch, editor?: string): string {
  const located = report.file?.match(/^(.*):(\d+):(\d+)$/)
  const file =
    report.file === undefined
      ? ""
      : editor !== undefined && located
        ? sourceLink(located[1]!, Number(located[2]), Number(located[3]), report.file)
        : escapeHtml(report.file)
  return [
    `<section data-hamur-hydration-report>`,
    `<h2>Hydration mismatch in ${escapeHtml(report.component)}</h2>`,
    report.reason ? `<p data-hamur-hydration-reason>${escapeHtml(report.reason)}</p>` : "",
    `<p>${escapeHtml(report.path)}${report.route ? ` · route ${escapeHtml(report.route)}` : ""}</p>`,
    file ? `<p data-hamur-hydration-file>${file}</p>` : "",
    `<div class="hamur-sides"><div><h3>Server</h3><pre data-hamur-hydration-server>${markedDifference(report.server, report.client)}</pre></div><div><h3>Client</h3><pre data-hamur-hydration-client>${markedDifference(report.client, report.server)}</pre></div></div>`,
    `</section>`,
  ].join("")
}

/** `devServer.hydrationMismatch: "overlay"`: adds `report` to the dismissible hydration panel at the bottom of the page. */
export function showHydrationMismatch(report: HydrationMismatch, editor?: string): void {
  let panel = document.getElementById(HYDRATION_PANEL_ID)
  if (!panel) {
    const holder = document.createElement("div")
    holder.innerHTML = trustedHTML(
      `<div id="${HYDRATION_PANEL_ID}" role="dialog" aria-label="Hydration mismatch"><style>${HYDRATION_STYLE}</style><button type="button" data-hamur-hydration-close>Dismiss</button></div>`,
    ) as string
    panel = holder.firstElementChild as HTMLElement
    const shown = panel
    shown.querySelector("[data-hamur-hydration-close]")?.addEventListener("click", () => shown.remove())
    if (editor !== undefined) bindEditorLinks(shown, editor)
    document.body.append(shown)
  }
  panel.insertAdjacentHTML("beforeend", trustedHTML(hydrationMarkup(report, editor)) as string)
}

export const NOTICE_PANEL_ID = appGlobal("_notice")

const NOTICE_STYLE = `#${NOTICE_PANEL_ID}{position:fixed;left:16px;right:16px;top:16px;z-index:2147483646;max-height:30vh;overflow:auto;background:#18181b;color:#eee;font:13px/1.5 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;border-top:4px solid #f59e0b;border-radius:6px;padding:12px 16px;box-shadow:0 8px 32px rgba(0,0,0,.5)}
#${NOTICE_PANEL_ID} p{margin:0 0 4px;word-break:break-word}
#${NOTICE_PANEL_ID} button{float:right;font:inherit;background:#3f3f46;color:#fff;border:0;border-radius:4px;padding:2px 10px;cursor:pointer}`

/** Adds `text` as a line of the dismissible dev notice at the top of the page. */
export function showDevNotice(text: string): void {
  let panel = document.getElementById(NOTICE_PANEL_ID)
  if (!panel) {
    const holder = document.createElement("div")
    holder.innerHTML = trustedHTML(
      `<div id="${NOTICE_PANEL_ID}" role="status"><style>${NOTICE_STYLE}</style><button type="button" data-hamur-notice-close>Dismiss</button></div>`,
    ) as string
    const created = holder.firstElementChild as HTMLElement
    created.querySelector("[data-hamur-notice-close]")?.addEventListener("click", () => created.remove())
    document.body.append(created)
    panel = created
  }
  panel.insertAdjacentHTML("beforeend", trustedHTML(`<p data-hamur-notice>${escapeHtml(text)}</p>`) as string)
}

const BLOB_FRAME = /blob:https?:\/\/[^\s()]+?(?=:\d+:\d+)/g

/** Bun runs a hot-updated module from a `blob:` URL only this page can read: its source map goes with the report. */
async function blobMaps(stack: string): Promise<Record<string, string>> {
  const maps: Record<string, string> = {}
  for (const url of new Set(stack.match(BLOB_FRAME))) {
    try {
      const reference = (await (await fetch(url)).text()).match(/\/\/# sourceMappingURL=(\S+)\s*$/)?.[1]
      if (reference) maps[url] = await (await fetch(new URL(reference, location.href))).text()
    } catch {}
  }
  return maps
}

async function report(error: unknown): Promise<void> {
  const value = error instanceof Error ? error : new Error(String(error))
  return send(`${value.name}: ${value.message}`, value.stack ?? "", diagnosticCodeOf(value))
}

async function send(message: string, stack: string, code?: string): Promise<void> {
  const fallback: OverlayInfo = code ? { message, code, stack } : { message, stack }
  try {
    const response = await fetch(OVERLAY_ENDPOINT, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ message, stack, code, maps: await blobMaps(stack) }),
    })
    show(response.ok ? ((await response.json()) as OverlayInfo) : fallback)
  } catch {
    show(fallback)
  }
}

/** The module `hamur dev` rewrites to make Bun read the changes it kept; an update that holds only it changes nothing in the page. */
export const DEV_TICK_FILE = "__tick.ts"

/** Bun hands the modules of each hot update to this function of `globalThis`, and emits `bun:beforeUpdate` before it returns. */
const HMR_UPDATE = Symbol.for("bun:hmr")

/**
 * The listeners of `bun:beforeUpdate` and `bun:afterUpdate` that reload the page on the first hot update after a runtime
 * error, like Bun, and close the overlay after one. An update that changes nothing is neither: the tick module alone, or
 * modules with the code the last update gave them, which is how Bun's second change event for one save arrives. Otherwise
 * the update an edit made would be undone by the one that follows it. `stop` leaves Bun's function as it was.
 */
export function followUpdates(
  hook: OverlayHook,
  reload: () => void,
  close: () => void,
): { before(): void; after(): void; stop(): void } {
  const scope = globalThis as unknown as Record<symbol, unknown>
  const bun = scope[HMR_UPDATE]
  const codes = new Map<string, string>()
  let idle = false
  if (typeof bun === "function")
    scope[HMR_UPDATE] = (modules: Record<string, unknown>, ...rest: unknown[]) => {
      idle = true
      for (const [id, module] of Object.entries(modules)) {
        if (id.endsWith(`/${DEV_TICK_FILE}`)) continue
        const code = String(module)
        if (codes.get(id) !== code) idle = false
        codes.set(id, code)
      }
      return bun(modules, ...rest)
    }
  let started = 0
  let closed = 0
  return {
    before() {
      if (idle) return
      started++
      if (hook.failed) reload()
    },
    after() {
      if (started === closed) return
      closed = started
      close()
    },
    stop() {
      if (typeof bun === "function") scope[HMR_UPDATE] = bun
    },
  }
}

/**
 * Dev only: shows the runtime errors the hook script takes over the app, and closes the overlay after the next
 * hot update; like Bun, the first hot update after a runtime error reloads the page. With `editor`, the open-in-editor
 * route, its file and stack frames open in the editor.
 */
export function installOverlay(editor?: string): () => void {
  const hook = (globalThis as Record<string, unknown>)[OVERLAY_HOOK] as OverlayHook | undefined
  if (!hook) return () => {}
  editorEndpoint = editor
  hook.report = (error) => void report(error)
  for (const error of hook.errors.splice(0)) hook.report(error)
  const workers = typeof BroadcastChannel === "undefined" ? undefined : new BroadcastChannel(OVERLAY_CHANNEL)
  if (workers)
    workers.onmessage = ({ data }: MessageEvent<{ message?: unknown; stack?: unknown } | null>) =>
      void send(String(data?.message ?? "Error"), String(data?.stack ?? ""))
  const updates = followUpdates(hook, () => location.reload(), close)
  if (import.meta.hot) {
    import.meta.hot.on("bun:beforeUpdate", updates.before)
    import.meta.hot.on("bun:afterUpdate", updates.after)
  }
  return () => {
    hook.report = undefined
    workers?.close()
    updates.stop()
  }
}
