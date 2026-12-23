import { requestOf, type RequestInput } from "../../shared/request-input.ts"
import type { RouteRule } from "../../config/types.ts"
import type { RouteTable } from "../../app/routes.ts"
import { MalformedPathError } from "../../router/index.ts"
import { runtimeInfo, type HamurEvent } from "../../server/event.ts"
import { answerCors } from "../../server/cors.ts"
import { corsPlan } from "../../shared/cors-plan.ts"
import { skipsCaches } from "../../server/draft.ts"
import { isFullPayload, isPrerender } from "../../shared/prerender.ts"
import { decodeSegment } from "../../shared/route-rules.ts"
import {
  contentType,
  publicNames,
  resolveStaticPath,
  servePublic,
  staticCandidates,
  type StaticOptions,
} from "../../shared/static.ts"
import { locationHeaders, redirectedForm, redirectTarget, stripBase, type TrailingSlash } from "../../shared/url.ts"
import { withCorsHeaders, withStepHeaders } from "./response.ts"

const HTML = /^text\/html/i
const PAYLOAD_FILE = /\/_payload\.json(?:\.(?:br|zst|gz))?$/

/** What the static step reads; it sets nothing here, and only the CORS headers of a file under a `cors` rule on `event.response`. */
export interface StaticContext {
  table: RouteTable
  baseURL: string
  builtBaseURL: string
  baseMoved: boolean
  /** The built assets' prefix under the build's base, when the base moved at run time. */
  builtAssets: string | undefined
  files: Pick<StaticOptions, "read" | "assetsPath" | "table"> | undefined
  /** The files under an access rule that the build moved out of the directory the platform serves. */
  guardedFiles: Pick<StaticOptions, "read" | "assetsPath" | "table"> | undefined
  assetsBinding: boolean
  forTenant: (event: HamurEvent) => boolean
  trailingSlash: TrailingSlash
}

/**
 * Whether a file may answer a path of the URL: by the names of the files the build listed, and always where nothing lists them. The
 * step still asks the disk, since a listed file may be gone.
 */
export function fileNames({
  files,
  guardedFiles,
  assetsBinding,
  baseURL,
  builtBaseURL,
  builtAssets,
}: Omit<StaticContext, "table" | "baseMoved" | "forTenant" | "trailingSlash">): (path: string) => boolean {
  const readers = [files, guardedFiles].filter((reader) => reader !== undefined)
  if (assetsBinding || readers.some(({ table }) => table === undefined)) return () => true
  const listedNames: string[] = []
  for (const reader of readers) publicNames(reader.table!, listedNames)
  const names = new Set(listedNames)
  if (names.size === 0) return () => false
  const listed = (path: string, base: string) => {
    const below = stripBase(path, base)
    return below !== undefined && names.has(decodeSegment(below))
  }
  return (path) =>
    listed(path, baseURL) || (builtAssets !== undefined && path.startsWith(builtAssets) && listed(path, builtBaseURL))
}

/** The file that answers the request, with the headers of the rule's `cors`, whose own step runs after the files; in a target pass (`pass`) with those the first pass set. */
export async function staticStep(
  context: StaticContext,
  request: RequestInput,
  event: HamurEvent,
  url: URL,
  rule: RouteRule,
  pass: boolean,
  guarded = false,
): Promise<Response | undefined> {
  const answer =
    (pass ? undefined : slashAnswer(context, request, event, url)) ??
    (await fileAnswer(context, request, event, url, guarded))
  if (!answer) return undefined
  if (pass) return withStepHeaders(answer, event)
  return withRuleCors(answer, event, rule)
}

/**
 * The redirect to the form `app.trailingSlash` gives the address of a prerendered page, whose file would answer both. A request whose
 * page renders on demand gets it from the step of the pages.
 */
function slashAnswer(context: StaticContext, request: RequestInput, event: HamurEvent, url: URL): Response | undefined {
  const { baseURL, trailingSlash, files, guardedFiles, baseMoved } = context
  const to = redirectedForm(url.pathname, baseURL, trailingSlash)
  if (to === undefined || (request.method !== "GET" && request.method !== "HEAD")) return undefined
  const names = staticCandidates(stripBase(url.pathname, baseURL)!)
  const found = [guardedFiles?.table, files?.table].flatMap((table) =>
    names.flatMap((name) => (table && Object.hasOwn(table, name) ? table[name]! : [])),
  )[0]
  if (!found?.page || baseMoved || skipsCaches(event) || context.forTenant(event)) return undefined
  return new Response(null, { status: 308, headers: locationHeaders(redirectTarget(`${to}${url.search}`)) })
}

/** A file's answer with the headers of the rule's `cors`. */
export function withRuleCors(answer: Response, event: HamurEvent, rule: RouteRule): Response {
  if (!rule.cors) return answer
  answerCors(event, corsPlan(rule.cors === true ? {} : rule.cors))
  return withCorsHeaders(answer, event)
}

/**
 * The file that answers the request: from `guardedFiles` under the run-time base, then from `files` under it and then the build's, or
 * from the `ASSETS` binding. `guarded`: an access rule covers the path, so the answer is `private`.
 */
async function fileAnswer(
  context: StaticContext,
  request: RequestInput,
  event: HamurEvent,
  url: URL,
  guarded: boolean,
): Promise<Response | undefined> {
  // The crawl asks for a page's whole payload once the page's own file is on disk.
  if (isFullPayload(request)) return undefined
  const { files, guardedFiles, baseURL, builtBaseURL, builtAssets, assetsBinding } = context
  const fromFiles = async (options: StaticOptions) =>
    (await staticAnswer(context, request, event, url, { ...options, baseURL })) ??
    (builtAssets && url.pathname.startsWith(builtAssets)
      ? await staticAnswer(context, request, event, url, { ...options, baseURL: builtBaseURL })
      : undefined)
  // no rule runs for a path outside the run-time base, so a guarded file is never looked up under the build's
  const found = guardedFiles
    ? await staticAnswer(context, request, event, url, { ...guardedFiles, baseURL, guarded: true })
    : undefined
  if (found) return found
  return files
    ? await fromFiles({ ...files, guarded })
    : assetsBinding
      ? await bindingAnswer(context, requestOf(request), event, url)
      : undefined
}

/** Whether any page matches the path, a catch-all included. */
function pageMatches({ table }: StaticContext, url: URL): boolean {
  try {
    return table.match(url.pathname) !== undefined
  } catch (error) {
    if (error instanceof MalformedPathError) return false
    throw error
  }
}

/**
 * The static step. For a request that skips caches (draft mode, `bypassCache`) an HTML file at a path a page matches is a prerendered page, which renders on demand
 * instead. The build's table tells it apart by name; where there is none, a probe without the conditional headers does, since a 304
 * carries no content type. Other files are served as they are.
 */
async function staticAnswer(
  context: StaticContext,
  request: RequestInput,
  event: HamurEvent,
  url: URL,
  options: StaticOptions,
): Promise<Response | undefined> {
  if (isPrerender(request)) options = withoutHtmlSibling(url, options)
  const tenant = context.forTenant(event)
  if (!skipsCaches(event) && !context.baseMoved && !tenant) return servePublic(request, options)
  if (PAYLOAD_FILE.test(url.pathname)) return undefined
  const { table } = options
  if (table) {
    const rendered = (name: string) =>
      Object.hasOwn(table, name) && HTML.test(contentType(name)) && pageMatches(context, url)
    return servePublic(request, { ...options, read: async (name) => (rendered(name) ? undefined : options.read(name)) })
  }
  const headers = new Headers(requestOf(request).headers)
  for (const name of ["if-none-match", "if-modified-since", "if-range", "range"]) headers.delete(name)
  const probe = await servePublic(new Request(request.url, { method: "HEAD", headers }), options)
  if (probe && HTML.test(probe.headers.get("content-type") ?? "") && pageMatches(context, url)) return undefined
  return probe ? servePublic(request, options) : undefined
}

/** A prerender never answers `<path>` with a public `<path>.html`; the page renders, and the keep rule decides its own file. */
function withoutHtmlSibling(url: URL, options: StaticOptions): StaticOptions {
  const below = stripBase(url.pathname, options.baseURL ?? "/")
  const path = below === undefined || below === "/" ? undefined : resolveStaticPath(below.replace(/\/$/, ""))
  if (path === undefined) return options
  const sibling = `${path}.html`
  return { ...options, read: (name) => (name === sibling ? Promise.resolve(undefined) : options.read(name)) }
}

/** The static step on a Worker whose `assets.run_worker_first` sent the request here: the binding's answer, a miss left to the next step. */
async function bindingAnswer(
  context: StaticContext,
  request: Request,
  event: HamurEvent,
  url: URL,
): Promise<Response | undefined> {
  if (request.method !== "GET" && request.method !== "HEAD") return undefined
  const below = stripBase(url.pathname, context.baseURL)
  // 404.html is the platform's answer to a miss, not a page
  if (below === undefined || /^\/404\/?$/.test(below) || !staticCandidates(below).length) return undefined
  const binding = runtimeInfo(event).env?.ASSETS as { fetch(request: Request): Promise<Response> } | undefined
  if (typeof binding?.fetch !== "function") return undefined
  const draft = skipsCaches(event) || context.forTenant(event)
  if (draft && PAYLOAD_FILE.test(url.pathname)) return undefined
  let asked = request
  if (draft) {
    const headers = new Headers(request.headers)
    for (const name of ["if-none-match", "if-modified-since", "if-range", "range"]) headers.delete(name)
    asked = new Request(request, { headers })
  }
  const answer = await binding.fetch(asked)
  if (
    answer.status === 404 ||
    (draft && HTML.test(answer.headers.get("content-type") ?? "") && pageMatches(context, url))
  ) {
    await answer.body?.cancel().catch(() => {})
    return undefined
  }
  return answer
}
