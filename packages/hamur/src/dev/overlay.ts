import { readdir } from "node:fs/promises"
import { isAbsolute, resolve, sep } from "node:path"
import { fileURLToPath } from "node:url"
import { buildLogger } from "../log/index.ts"
import { jsxPosition } from "../config/errors.ts"
import { OVERLAY_HOOK, OVERLAY_ID, diagnosticCodeOf, overlayMarkup, type OverlayInfo } from "../runtime/overlay.ts"
import { slashPath } from "../shared/slash-path.ts"
import {
  createSourceMapper,
  hasInlineMap,
  throughInlineMap,
  type OriginalPosition,
  type RawSourceMap,
} from "../shared/sourcemap.ts"

export interface StackFrame {
  location: string
  line: number
  column: number
}

const FRAME = /((?:blob:)?(?:https?|file):\/\/[^\s()]+|\b[A-Za-z]:[\\/][^\s():]+|\/[^\s():]+):(\d+):(\d+)/g
const CORE_DIR = slashPath(fileURLToPath(new URL("..", import.meta.url)))

/** `file:line:column` locations of a V8, JavaScriptCore or Firefox stack, top first. */
export function stackFrames(stack: string): StackFrame[] {
  return [...stack.matchAll(FRAME)].map((match) => ({
    location: match[1]!,
    line: Number(match[2]),
    column: Number(match[3]),
  }))
}

/** Two lines either side of `line`, numbered, with `>` and a caret under `column`. */
export function codeFrame(source: string, line: number, column?: number): string {
  const lines = source.replace(/\r?\n$/, "").split(/\r?\n/)
  const first = Math.max(1, line - 2)
  const last = Math.min(lines.length, line + 2)
  const width = String(last).length
  const out: string[] = []
  for (let number = first; number <= last; number++) {
    const marker = number === line ? ">" : " "
    out.push(`${marker} ${String(number).padStart(width)} | ${lines[number - 1]}`)
    if (number === line && column) out.push(`  ${" ".repeat(width)} | ${" ".repeat(column - 1)}^`)
  }
  return out.join("\n")
}

export function appFile(path: string): boolean {
  const file = slashPath(path)
  return !file.includes("/node_modules/") && !file.startsWith(CORE_DIR)
}

async function frameAt(file: string, line: number, column: number, content?: string): Promise<OverlayInfo | undefined> {
  const source =
    content ??
    (await Bun.file(file)
      .text()
      .catch(() => undefined))
  return source === undefined ? undefined : { message: "", file, line, column, frame: codeFrame(source, line, column) }
}

function describe(error: unknown): { message: string; stack: string } {
  const value = error instanceof Error ? error : new Error(String(error))
  return { message: `${value.name}: ${value.message}`, stack: value.stack ?? "" }
}

/** The plugin output of each module in the chunk maps of `chunkDir` that ends with an inline map, by absolute path. */
async function pluginOutputs(chunkDir: string): Promise<Map<string, string>> {
  const outputs = new Map<string, string>()
  const names = await readdir(chunkDir).catch(() => [] as string[])
  await Promise.all(
    names
      .filter((name) => name.endsWith(".map"))
      .map(async (name) => {
        const map = (await Bun.file(resolve(chunkDir, name))
          .json()
          .catch(() => undefined)) as RawSourceMap | undefined
        map?.sources.forEach((source, index) => {
          const content = map.sourcesContent?.[index]
          if (content && (hasInlineMap(content) || (/\.[jt]sx$/.test(source) && content.includes(" data-hamur-src="))))
            outputs.set(resolve(chunkDir, source), content)
        })
      }),
  )
  return outputs
}

/**
 * SSR errors: Bun already maps the process's stack to the sources, so the first app frame is read from disk. For a
 * module a compile plugin produced (vue, svelte) that position is still one of the plugin's output; `chunkDir`, the
 * folder of the SSR build, holds the output in its chunk maps, and its inline map leads on to the original.
 */
export async function serverOverlayInfo(error: unknown, chunkDir?: string): Promise<OverlayInfo> {
  const cause = error instanceof Error && error.cause instanceof Error ? error.cause : error
  const { message, stack } = describe(cause)
  const outputs = chunkDir ? await pluginOutputs(chunkDir) : new Map<string, string>()
  const mapped = new Map<string, string>()
  let found: OverlayInfo | undefined
  for (const frame of stackFrames(stack)) {
    const file = frame.location.startsWith("file:") ? fileURLToPath(frame.location) : frame.location
    if (!isAbsolute(file) || !appFile(file)) continue
    const content = outputs.get(file)
    const position = content
      ? throughInlineMap({ source: file, line: frame.line, column: frame.column, content })
      : undefined
    if (position?.content && /\.[jt]sx$/.test(file)) {
      const text = position.content.split(/\r?\n/)[position.line - 1]
      const saved = text && jsxPosition(file, position.line, position.column, text)
      if (saved) {
        position.column = saved.column
        position.content = saved.content
      }
    }
    if (position)
      mapped.set(
        `${frame.location}:${frame.line}:${frame.column}`,
        `${frame.location}:${position.line}:${position.column}`,
      )
    found ??= await frameAt(file, position?.line ?? frame.line, position?.column ?? frame.column, position?.content)
  }
  const mappedStack = mapped.size === 0 ? stack : stack.replace(FRAME, (location) => mapped.get(location) ?? location)
  const code = diagnosticCodeOf(error) ?? diagnosticCodeOf(cause)
  return { ...found, message, ...(code ? { code } : {}), stack: mappedStack }
}

const STACK_LINES = 30

/** The thrown value's stack lines after the first, mapped as the overlay maps them, paths relative to `rootDir`; app frames first. */
export async function mappedStack(error: unknown, chunkDir: string | undefined, rootDir: string): Promise<string[]> {
  const { stack = "" } = await serverOverlayInfo(error, chunkDir)
  const prefix = rootDir.endsWith(sep) ? rootDir : rootDir + sep
  const lines = stack
    .split("\n")
    .slice(1)
    .map((line) => line.trim())
    .filter(Boolean)
  const ours = (line: string) => {
    const text = slashPath(line)
    return !text.includes("/node_modules/") && !text.includes(CORE_DIR)
  }
  const shown = (line: string) => {
    const [head, ...rest] = line.split(prefix)
    return [head, ...rest.map(slashPath)].join("")
  }
  return [...lines.filter(ours), ...lines.filter((line) => !ours(line))].map(shown).slice(0, STACK_LINES)
}

export type Loader = (url: string) => Promise<string | undefined>

/**
 * Client errors: frames point at the dev bundler's `/_bun/client/*.js`, or at a `blob:` URL for a hot-updated module;
 * their source maps lead back to the app files (real paths, which `appPath` maps). A blob is gone for
 * the runner, so its map comes with the report in `maps`.
 */
export async function clientOverlayInfo(
  report: { message: string; stack: string; maps?: Record<string, string> },
  load: Loader,
  appPath: (file: string) => string = (file) => file,
): Promise<OverlayInfo> {
  const { message, stack, maps } = report
  const mappers = new Map<
    string,
    Promise<((line: number, column: number) => OriginalPosition | undefined) | undefined>
  >()
  const mapperFor = (url: string) => {
    let mapper = mappers.get(url)
    if (!mapper) {
      mapper = (async () => {
        if (url.startsWith("blob:"))
          return maps?.[url] ? createSourceMapper(JSON.parse(maps[url]) as RawSourceMap) : undefined
        const js = await load(url)
        const reference = js?.match(/\/\/# sourceMappingURL=(\S+)\s*$/)?.[1]
        if (!reference) return undefined
        const text = await load(new URL(reference, url).href)
        return text ? createSourceMapper(JSON.parse(text) as RawSourceMap) : undefined
      })().catch(() => undefined)
      mappers.set(url, mapper)
    }
    return mapper
  }
  const mapped = new Map<string, string>()
  let found: OverlayInfo | undefined
  for (const frame of stackFrames(stack)) {
    if (!/^(?:blob:)?https?:/.test(frame.location)) continue
    const outer = (await mapperFor(frame.location))?.(frame.line, frame.column)
    if (!outer?.source.startsWith("file:")) continue
    const position = throughInlineMap(outer)
    const file = appPath(fileURLToPath(position.source))
    mapped.set(`${frame.location}:${frame.line}:${frame.column}`, `${file}:${position.line}:${position.column}`)
    if (!found && appFile(file)) found = await frameAt(file, position.line, position.column, position.content)
  }
  const mappedStack = stack.replace(FRAME, (location) => mapped.get(location) ?? location)
  return found ? { ...found, message, stack: mappedStack } : { message, stack: mappedStack }
}

export const OVERLAY_HEADER = "x-hamur-overlay"

/** Inline: the dismiss button, the editor links (as `bindEditorLinks`), and a reload once the page answers without the overlay (the fix was saved). */
const PAGE_SCRIPT = `<script>(()=>{const o=document.getElementById(${JSON.stringify(OVERLAY_ID)});o&&o.querySelector("[data-hamur-overlay-close]").addEventListener("click",()=>o.remove());const u=o&&o.getAttribute("data-hamur-editor");u&&o.addEventListener("click",(e)=>{const a=e.target.closest&&e.target.closest("a[data-hamur-file]");if(!a)return;e.preventDefault();fetch(u,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({file:a.getAttribute("data-hamur-file"),line:Number(a.getAttribute("data-hamur-line")),column:Number(a.getAttribute("data-hamur-column"))})}).then(async(r)=>{r.ok||console.warn("[hamur] open-in-editor: "+await r.text())}).catch(()=>{})});const t=setInterval(async()=>{try{const r=await fetch(location.href,{method:"HEAD",headers:{accept:"text/html"}});if(!r.headers.has(${JSON.stringify(OVERLAY_HEADER)})){clearInterval(t);location.reload();}}catch{}},1000);})()</script>`

/**
 * A classic inline script runs before the dev client's module scripts, so its `window` listeners come before Bun's
 * HMR client's whatever the browser does with capture at `window`. It stops each runtime error there and keeps it
 * for `installOverlay` (`OverlayHook`); build errors stay with Bun's overlay.
 */
export const OVERLAY_HOOK_SOURCE = `(()=>{const h={errors:[],failed:false};globalThis[${JSON.stringify(OVERLAY_HOOK)}]=h;const t=(e,v)=>{e.stopImmediatePropagation();h.failed=true;h.report?h.report(v):h.errors.push(v)};addEventListener("error",(e)=>e.error||!/\\/worker\\/[0-9a-f]{8}\\.js$/.test(e.filename)?t(e,e.error??e.message):e.stopImmediatePropagation());addEventListener("unhandledrejection",(e)=>t(e,e.reason))})()`

export const OVERLAY_HOOK_SCRIPT = `<script>${OVERLAY_HOOK_SOURCE}</script>`

/** True for an error that broke rendering, not one the app raised on purpose (`createError` with a 4xx status). */
export function overlayWorthy(error: unknown): boolean {
  if (!(error instanceof Error)) return true
  const status = (error as { status?: unknown }).status
  return typeof status !== "number" || status >= 500
}

/** An SSR HTML error response with the overlay over it; with `editor`, the open-in-editor route, its locations are links. */
export async function withOverlay(
  response: Response,
  error: unknown,
  chunkDir?: string,
  log: string[] = [],
  build: readonly string[] = [],
  editor?: string,
): Promise<Response> {
  if (!overlayWorthy(error) || !response.headers.get("content-type")?.startsWith("text/html")) return response
  const html = await response.text()
  const overlay = `${overlayMarkup({ ...(await serverOverlayInfo(error, chunkDir)), build: [...build], log, ...(editor === undefined ? {} : { editor }) })}${PAGE_SCRIPT}`
  const index = html.lastIndexOf("</body>")
  const body = index === -1 ? `${html}${overlay}` : `${html.slice(0, index)}${overlay}${html.slice(index)}`
  const headers = new Headers(response.headers)
  headers.delete("content-length")
  headers.set(OVERLAY_HEADER, "1")
  return new Response(body, { status: response.status, statusText: response.statusText, headers })
}

/** Reads only the dev bundler's own output (`/_bun/…`, and the worker files under `workerPrefix`) from this server, whatever host a page's stack names. */
export function bundleLoader(origin: URL, init: BunFetchRequestInit | undefined, workerPrefix?: string): Loader {
  return async (url) => {
    const { pathname } = new URL(url)
    return pathname.startsWith("/_bun/") || (workerPrefix !== undefined && pathname.startsWith(workerPrefix))
      ? (await fetch(new URL(pathname, origin), init)).text()
      : undefined
  }
}

function pagePath(referer: string | null): string | undefined {
  if (referer === null) return undefined
  try {
    return new URL(referer).pathname
  } catch {
    return undefined
  }
}

/** The runner's answer to the client overlay's report: the error mapped through the dev bundler's source maps, also logged. */
export async function overlayResponse(
  request: Request,
  origin: URL,
  init: BunFetchRequestInit | undefined,
  appPath: (file: string) => string,
  build: readonly string[] = [],
  workerPrefix?: string,
  record?: (info: OverlayInfo, url: string | undefined) => void,
): Promise<Response> {
  const load = bundleLoader(origin, init, workerPrefix)
  const report = (await request.json().catch(() => ({}))) as {
    message?: unknown
    stack?: unknown
    code?: unknown
    maps?: unknown
  }
  const maps =
    report.maps && typeof report.maps === "object"
      ? Object.fromEntries(
          Object.entries(report.maps).filter((entry): entry is [string, string] => typeof entry[1] === "string"),
        )
      : undefined
  const code = diagnosticCodeOf({ code: report.code })
  const info = {
    ...(await clientOverlayInfo(
      { message: String(report.message ?? "Error"), stack: String(report.stack ?? ""), maps },
      load,
      appPath,
    )),
    ...(code ? { code } : {}),
  }
  buildLogger("hamur").error(`Client error: ${info.message}${info.stack ? `\n${info.stack}` : ""}`)
  record?.(info, pagePath(request.headers.get("referer")))
  return Response.json(build.length ? { ...info, build: [...build] } : info)
}
