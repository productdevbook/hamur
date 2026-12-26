import { assetAttributes, type CrossOrigin } from "../shared/csp.ts"
import { escapeHtml, jsonForScript } from "../shared/escape.ts"
import type { AppContext } from "../app/app.ts"
import type { ResolvedRoute } from "../adapter/types.ts"
import type { HamurEvent } from "../server/event.ts"
import { payloadTypesOf } from "../app/payload.ts"
import { stringify, type DeferredWrite, type TaintCheck } from "../shared/stringify.ts"
import { mergeAttributes, type DocumentTemplate } from "../shared/document-template.ts"
import {
  appGlobal,
  chunkPrefix,
  DEFAULT_APP_ID,
  deferPartId,
  envTagId,
  globalAccess,
  islandElement,
  modulesId,
  payloadId,
  scopedApp,
} from "../shared/app-id.ts"
import type { ClientPaths } from "../app/client-paths.ts"
import type { PrefetchFile } from "./start-trigger.ts"
import type { SpeculationRules } from "../config/types.ts"
import { parsePattern } from "../router/index.ts"
import { ruleSegments, speculationOffPatterns, type RouteRuleTable } from "../shared/route-rules.ts"

export interface RenderHtmlParts {
  htmlAttrs: string
  head: string[]
  bodyAttrs: string
  bodyPrepend: string[]
  body: string
  bodyAppend: string[]
  /** The request's CSP nonce, for a hook that pushes its own script. */
  nonce?: string
}

export interface DocumentHooks {
  "render:html": (parts: RenderHtmlParts) => void | Promise<void>
  /** The whole document of a streamed page render; a returned stream replaces it for the hooks after and the answer. */
  "render:stream": (
    stream: ReadableStream<Uint8Array>,
    ctx: { event: HamurEvent; route: ResolvedRoute },
  ) => ReadableStream<Uint8Array> | void | Promise<ReadableStream<Uint8Array> | void>
  /** Once per page document or error page; a returned `Response` replaces it for the hooks after and the answer. */
  "render:response": (response: Response, ctx: { event: HamurEvent }) => Response | void | Promise<Response | void>
}

export interface DocumentAssets {
  entry: string
  js: string[]
  /** The global CSS. */
  css: string[]
  /** The CSS of the islands the page rendered: before `routeCss`, whose place a stylesheet of both keeps, so the page's own order holds. */
  islandCss?: string[]
  /** The CSS of the app root, the layout and the matched routes, outermost first; linked with `data-hamur-css`. */
  routeCss?: string[]
  /** The CSS of the components the page's documents took from files, marked `data-hamur-component` and linked after the first `layoutCss` of `routeCss`, the root's and the layout's; one that is also another's keeps its place. */
  componentCss?: string[]
  layoutCss?: number
  /** Each stylesheet of `islandCss` whose rules other stylesheets hold too, and their URLs (`Manifest.islands.held`); only for an island page, as a hydrated one drops its stylesheet at a navigation and may keep the island. */
  held?: ReadonlyArray<{ css: string; by: string[] }>
  /** A stylesheet of both `islandCss` and `routeCss` is marked `data-hamur-component`, so no navigation removes it. */
  keepIslandCss?: boolean
}

const nonceAttr = (nonce: string | undefined) => (nonce ? ` nonce="${escapeHtml(nonce)}"` : "")

/** The digests of the client manifest by URL and `app.crossOrigin`; absent, the tags carry neither attribute. */
export interface Subresources {
  /** Nonced links bypass these slots, one per URL in the build's chunk graph. */
  preloads?: Map<string, string>
  integrity?: Record<string, string>
  crossOrigin?: CrossOrigin | false
  /** The text of the stylesheets written as `<style data-hamur-href>` instead of a link, by URL. */
  inline?: Record<string, string>
}

function attributes(
  rel: string | undefined,
  url: string,
  nonce: string | undefined,
  { integrity, crossOrigin }: Subresources,
): string {
  return assetAttributes(rel, undefined, { nonce, integrity: integrity?.[url], crossOrigin })
    .map(([name, value]) => ` ${name}="${escapeHtml(value)}"`)
    .join("")
}

// The client's scripts never hold back the stylesheets, fonts and images of the first paint.
const LOW_PRIORITY = ' fetchpriority="low"'

const styleText = (css: string) => css.replace(/<\/(style)/gi, "<\\/$1")

/** The `islandCss` a page links: none another list has, and none whose rules a stylesheet of the page holds. */
const linkedIslandCss = ({ css, islandCss = [], routeCss = [], held = [] }: Omit<DocumentAssets, "entry" | "js">) => {
  const page = [...css, ...routeCss]
  return [...new Set(islandCss)].filter(
    (url) =>
      !page.includes(url) && !held.some((sheet) => sheet.css === url && sheet.by.some((by) => page.includes(by))),
  )
}

/** The stylesheets of a document. */
export function assetTags(
  {
    css,
    islandCss = [],
    routeCss = [],
    componentCss = [],
    layoutCss = 0,
    held = [],
    keepIslandCss = false,
  }: Omit<DocumentAssets, "entry" | "js">,
  nonce?: string,
  subresources: Subresources = {},
): string[] {
  if (!css.length && !routeCss.length && !componentCss.length && !islandCss.length) return []
  const seen = new Set<string>()
  const once = (urls: string[]) => urls.filter((url) => url && !seen.has(url) && seen.add(url))
  const link = (rel: string, url: string, extra = "") =>
    `<link rel="${rel}" href="${escapeHtml(url)}"${attributes(rel, url, nonce, subresources)}${extra}>`
  const sheet = (url: string, mark = "") => {
    const holds = held.flatMap((sheet) => (sheet.by.includes(url) ? sheet.css : []))
    // An island made in the browser looks here before it links its stylesheet.
    const own = holds.length ? `${mark} data-hamur-holds="${escapeHtml(holds.join(" "))}"` : mark
    const kept = componentCss.includes(url) || (keepIslandCss && mark !== "" && islandCss.includes(url))
    const extra = kept ? `${own} data-hamur-component` : own
    const text = subresources.inline?.[url]
    return text === undefined
      ? link("stylesheet", url, extra)
      : `<style data-hamur-href="${escapeHtml(url)}"${extra}${nonceAttr(nonce)}>${styleText(text)}</style>`
  }
  return [
    ...once(css).map((url) => sheet(url)),
    ...once(linkedIslandCss({ css, islandCss, routeCss, held })).map((url) => sheet(url)),
    ...once(routeCss.slice(0, layoutCss)).map((url) => sheet(url, " data-hamur-css")),
    ...once(componentCss.filter((url) => !routeCss.includes(url))).map((url) => sheet(url)),
    ...once(routeCss.slice(layoutCss)).map((url) => sheet(url, " data-hamur-css")),
  ]
}

/** The `modulepreload` links of `urls`. They go behind the page's content, since a server or proxy may send every file at one priority, whatever `fetchpriority` says. */
export function modulePreloads(urls: readonly string[], nonce?: string, subresources: Subresources = {}): string {
  const links = nonce ? undefined : subresources.preloads
  const tags: string[] = []
  for (const url of new Set(urls)) {
    if (!url) continue
    let link = links?.get(url)
    if (!link) {
      const known = link === ""
      link = `<link rel="modulepreload" href="${escapeHtml(url)}"${attributes("modulepreload", url, nonce, subresources)}${LOW_PRIORITY}>`
      if (known) links!.set(url, link)
    }
    tags.push(link)
  }
  return tags.join("")
}

/** `modulePreloads` as a script that adds the links to the head and removes itself: between two parts of a streamed body a link would stay among the nodes the client hydrates. */
export function modulePreloadScript(urls: readonly string[], nonce?: string, subresources: Subresources = {}): string {
  const links = [...new Set(urls)].filter(Boolean).map((url) => [
    ["href", url],
    ...assetAttributes("modulepreload", undefined, {
      nonce,
      integrity: subresources.integrity?.[url],
      crossOrigin: subresources.crossOrigin,
    }),
  ])
  return links.length
    ? `<script${nonceAttr(nonce)}>${jsonForScript(links).replace(/&/g, "\\u0026")}.forEach(function(a){var l=document.createElement("link");l.rel="modulepreload";l.setAttribute("fetchpriority","low");a.forEach(function(p){l.setAttribute(p[0],p[1])});document.head.append(l)});document.currentScript.remove()</script>`
    : ""
}

/** Preloads of the linked stylesheets. They go before the import map, which would hold back the links after it. */
export function stylePreloads(
  { css, islandCss, routeCss = [], held }: Omit<DocumentAssets, "entry" | "js">,
  nonce?: string,
  subresources: Subresources = {},
): string[] {
  if (!css.length && !routeCss.length && !islandCss?.length) return []
  return [...new Set([...css, ...linkedIslandCss({ css, islandCss, routeCss, held }), ...routeCss])]
    .filter((url) => url && subresources.inline?.[url] === undefined)
    .map(
      (url) =>
        `<link rel="preload" as="style" href="${escapeHtml(url)}"${attributes("stylesheet", url, nonce, subresources)}>`,
    )
}

/**
 * The text of the import map script, or `""` without one; its hash is what a hash policy lists for it. With
 * `integrity` the map gains an `integrity` section with every digest of it: the browser checks every module it fetches, an `import()`
 * of a URL the map does not name included, against the map's `integrity`, and the client reads a stylesheet's digest there.
 */
export function importMapText(imports: Record<string, string> | undefined, integrity?: Record<string, string>): string {
  if (!imports || !Object.keys(imports).length) return ""
  return jsonForScript(integrity && Object.keys(integrity).length ? { imports, integrity } : { imports })
}

/** The import map script of a text from `importMapText`, or `""` for an empty one. */
export function importMapTag(text: string, nonce?: string): string {
  return text ? `<script type="importmap"${nonceAttr(nonce)}>${text}</script>` : ""
}

/** The nonce where `__hamur_preload` reads it as `.nonce`; in a `nonce` attribute the browser hides it from the DOM and CSS selectors. */
export function nonceMeta(nonce: string): string {
  return `<meta property="csp-nonce" nonce="${escapeHtml(nonce)}">`
}

const LEADING_TAG = /^<(?:meta (?:charset=|name="viewport")|base )/

/** How many of `head`'s first tags are the charset and viewport metas and `<base>`, which everything else follows. */
export function leadingTags(head: string[]): number {
  let at = 0
  while (at < head.length && LEADING_TAG.test(head[at]!)) at++
  return at
}

/** `head` with `tags` after its leading charset and viewport metas and `<base>`. */
export function withImportMap(head: string[], ...tags: string[]): string[] {
  let any = false
  for (let i = 0; i < tags.length; i++) if (tags[i]) any = true
  if (!any) return head
  const at = leadingTags(head)
  const out = head.slice(0, at)
  for (let i = 0; i < tags.length; i++) if (tags[i]) out.push(tags[i]!)
  for (let i = at; i < head.length; i++) out.push(head[i]!)
  return out
}

export interface SpeculationSources {
  baseURL: string
  /** The client path list: its server routes, public files, `proxy`, `redirect` and `rewrite` patterns are never speculated. */
  paths: ClientPaths
  /** The patterns whose rule sets `speculation: false` are never speculated. */
  routeRules?: RouteRuleTable
  /** The patterns of the pages behind an access rule whose params are fixed, never speculated: a 401 to a prefetch would open the login dialog. */
  documentPages?: readonly string[]
  /** `false` leaves `documentPages` out in lower case too. */
  caseSensitive?: boolean
}

const URL_PATTERN_SPECIAL = /[\\*?+(){}:#]/g
// The text is decoded and URLPattern percent-encodes it again, except a literal `%`.
const patternText = (text: string) => text.replace(/%/g, "%25").replace(URL_PATTERN_SPECIAL, "\\$&")

/** `parts` as URL pattern text, an optional trailing slash after a pattern that ends in a segment. */
const urlPattern = (parts: string[], rest: "" | "/*" | "{/*}?") =>
  parts.length || rest ? `${parts.join("")}${rest || "{/}?"}` : "/"

/** A route rule pattern as a URL pattern: `:id` as is, `*` as a named group, `**` as `*`; a constraint is dropped. */
function rulePattern(pattern: string): string {
  const parts: string[] = []
  let rest: "" | "/*" | "{/*}?" = ""
  for (const [index, segment] of ruleSegments(pattern).entries()) {
    if (segment.kind === "static") parts.push(`/${patternText(segment.text)}`)
    else if (segment.kind === "one") parts.push(`/:${segment.name ?? `_${index}`}`)
    else if (segment.kind === "optional") parts.push(`/:${segment.name}?`)
    else rest = index === 0 ? "/*" : "{/*}?"
  }
  return urlPattern(parts, rest)
}

/** A server route pattern as a URL pattern, or a page pattern with `escapes`, in lower case with `lower`. */
function routePattern(pattern: string, escapes = false, lower = false): string {
  const literal = (text: string) => patternText(lower ? text.toLowerCase() : text)
  const parts: string[] = []
  let rest: "" | "/*" | "{/*}?" = ""
  for (const [index, segment] of parsePattern(pattern, { escapes }).entries()) {
    if (segment.kind === "static") parts.push(`/${literal(segment.text)}`)
    else if (segment.kind === "param") parts.push(`/:${segment.name}`)
    else if (segment.kind === "optional") parts.push(`/:${segment.name}?`)
    else if (segment.kind === "mixed")
      parts.push(
        segment.parts.some((part) => typeof part !== "string" && part.optional)
          ? `/:_${index}`
          : `/${segment.parts.map((part) => (typeof part === "string" ? literal(part) : `:${part.param}`)).join("")}`,
      )
    else rest = segment.kind === "catchAll" || index === 0 ? "/*" : "{/*}?"
  }
  return urlPattern(parts, rest)
}

const filePattern = (path: string) => (path.endsWith("/**") ? `${patternText(path.slice(0, -3))}/*` : patternText(path))

/** Links of a client document that the navigator leaves to the browser; every other page link it renders in place. */
const DOCUMENT_LINKS = 'a[data-hamur-reload], a[rel~="external"]'

const SWAPS = '[data-hamur-swap]:not([data-hamur-swap="false"])'
const SWAPS_NOT = '[data-hamur-swap="false"]'
/** The links of an island page that swap: `data-hamur-swap` on or above them, and no `"false"` in between. */
const SWAP_LINKS = `:is(${SWAPS}, ${SWAPS} *):not(${SWAPS} ${SWAPS_NOT}, ${SWAPS} ${SWAPS_NOT} *)`

/** A document with a client, whose rules select only the links the browser loads as documents; one whose islands run, whose rules leave out the links a swap takes; one that runs nothing. */
export type SpeculationKind = "client" | "islands" | "bare"

/** The text of the `<script type="speculationrules">` of a page document, or `""` when `option` names no action. */
export function speculationRulesText(
  option: SpeculationRules,
  kind: SpeculationKind,
  { baseURL, paths, routeRules, documentPages = [], caseSensitive = true }: SpeculationSources,
): string {
  const prefix = patternText(baseURL.replace(/\/+$/, ""))
  const excluded = new Set([
    `${prefix}/_hamur/*`,
    ...paths.server.map((pattern) => `${prefix}${routePattern(pattern)}`),
    ...documentPages.flatMap((page) =>
      (caseSensitive ? [false] : [false, true]).map((lower) => `${prefix}${routePattern(page, true, lower)}`),
    ),
    ...paths.public.map((path) => `${prefix}${filePattern(path)}`),
    ...[
      ...paths.proxy,
      ...paths.redirect,
      ...(paths.rewrite ?? []).map(([pattern]) => pattern),
      ...speculationOffPatterns(routeRules),
    ].map((pattern) => `${prefix}${rulePattern(pattern)}`),
  ])
  const where = {
    and: [
      { href_matches: `${prefix}/*` },
      ...(kind === "client" ? [{ selector_matches: DOCUMENT_LINKS }] : []),
      {
        not: {
          or: [
            ...[...excluded].map((href) => ({ href_matches: href })),
            { selector_matches: '[data-hamur-prefetch="none"]' },
            ...(kind === "islands" ? [{ selector_matches: SWAP_LINKS }] : []),
          ],
        },
      },
    ],
  }
  const rules: Record<string, unknown[]> = {}
  for (const action of ["prefetch", "prerender"] as const) {
    const eagerness = option[action]
    if (eagerness) rules[action] = [{ source: "document", where, eagerness }]
  }
  return Object.keys(rules).length ? jsonForScript(rules) : ""
}

/** The rules script, after the import map; `""` without rules. */
export function speculationRulesTag(text: string, nonce?: string): string {
  return text ? `<script type="speculationrules"${nonceAttr(nonce)}>${text}</script>` : ""
}

/** With `app`, its plugins' payload reducers write custom types too; with `deferred`, its promises are `$Q`. */
export function payloadScript(
  payload: unknown,
  nonce?: string,
  app?: AppContext,
  taint?: TaintCheck,
  deferred?: DeferredWrite,
  appId = DEFAULT_APP_ID,
): string {
  return `<script type="application/json" id="${payloadId(appId)}"${nonceAttr(nonce)}>${stringify(payload, "payload", undefined, app && payloadTypesOf(app), taint, deferred)}</script>`
}

/** Settles deferred value `id` in the browser; `text` is the serializer's output for its value (0) or masked error (1). */
export function resolveScript(id: number, state: 0 | 1, text: string, nonce?: string, appId = DEFAULT_APP_ID): string {
  return `<script${nonceAttr(nonce)}>(${globalAccess(appGlobal("_resolve", appId))}||=[]).push([${id},${state},${JSON.stringify(text)}])</script>`
}

const SWAP_BODY = `=function(i){var t=document.querySelector('template[data-hamur-defer="'+i+'"]'),p=document.getElementById(i);if(t){if(p)p.parentNode.replaceChild(t.content,p);t.remove()}};`

/** The template of deferred part `id` and the script that moves it in place of `<hamur-defer id="<appId>-d<id>">`; `define` writes `self.__<appId>_swap` before it. */
export function swapScript(id: number, html: string, nonce?: string, define = false, appId = DEFAULT_APP_ID): string {
  const swap = globalAccess(appGlobal("_swap", appId))
  const part = deferPartId(id, appId)
  return `<template data-hamur-defer="${part}">${html}</template><script${nonceAttr(nonce)}>${define ? swap + SWAP_BODY : ""}${swap}("${part}")</script>`
}

const DEFER_OPEN = "<hamur-defer "
const DEFER_CLOSE = "</hamur-defer>"

/** `html` with the element `<hamur-defer id="hamur-d<id>">…</hamur-defer>` replaced by `value`, for an answer sent whole. */
export function replaceDeferred(html: string, id: number, value: string, appId = DEFAULT_APP_ID): string {
  const open = `${DEFER_OPEN}id="${deferPartId(id, appId)}">`
  const start = html.indexOf(open)
  if (start < 0) return html
  let at = start + open.length
  for (let depth = 1; depth;) {
    const close = html.indexOf(DEFER_CLOSE, at)
    if (close < 0) return html
    const nested = html.indexOf(DEFER_OPEN, at)
    if (nested >= 0 && nested < close) {
      depth++
      at = nested + DEFER_OPEN.length
    } else {
      depth--
      at = close + DEFER_CLOSE.length
    }
  }
  return `${html.slice(0, start)}${value}${html.slice(at)}`
}

/** The public `app/env.ts` values in a tag of their own, which `#hamur/env/public` parses without the payload. */
export function envScript(
  env: Record<string, unknown> | undefined,
  nonce?: string,
  taint?: TaintCheck,
  appId = DEFAULT_APP_ID,
): string {
  return env
    ? `<script type="application/json" id="${envTagId(appId)}"${nonceAttr(nonce)}>${stringify(env, "env", undefined, undefined, taint)}</script>`
    : ""
}

const plain = (value: unknown): value is Record<string, unknown> => {
  if (typeof value !== "object" || value === null) return false
  const proto = Object.getPrototypeOf(value)
  return proto === Object.prototype || proto === null
}

/** The key paths of `app.modulePayload` as serialized: plain objects are walked, anything else is one entry. */
export function moduleEntries(modules: Record<string, unknown>, prefix = "", out = new Set<string>()): Set<string> {
  for (const [key, value] of Object.entries(modules)) {
    const path = `${prefix}${key}\0`
    out.add(path)
    if (plain(value)) moduleEntries(value, path, out)
  }
  return out
}

/** The entries of `modules` whose key path is not in `seen`, or `undefined` when there are none. */
export function lateModules(
  modules: Record<string, unknown>,
  seen: ReadonlySet<string>,
  prefix = "",
): Record<string, unknown> | undefined {
  let late: Record<string, unknown> | undefined
  for (const [key, value] of Object.entries(modules)) {
    const path = `${prefix}${key}\0`
    const added = !seen.has(path) ? value : plain(value) ? lateModules(value, seen, path) : undefined
    if (added !== undefined) (late ??= {})[key] = added
  }
  return late
}

/** The `app.modulePayload` entries written after the payload script, after a streamed body; `start` adds them to `payload.modules`. */
export function modulesScript(
  modules: unknown,
  nonce?: string,
  app?: AppContext,
  taint?: TaintCheck,
  appId = DEFAULT_APP_ID,
): string {
  return `<script type="application/json" id="${modulesId(appId)}"${nonceAttr(nonce)}>${stringify(modules, "payload.modules", undefined, app && payloadTypesOf(app), taint)}</script>`
}

/** The start of the tag `entryScript` writes for `entry`. */
export const entryScriptOpen = (entry: string): string => `<script type="module" src="${escapeHtml(entry)}"`

export function entryScript(entry: string, nonce?: string, subresources: Subresources = {}): string {
  return entry
    ? `${entryScriptOpen(entry)}${attributes(undefined, entry, nonce, subresources)}${LOW_PRIORITY}></script>`
    : ""
}

/**
 * The start trigger's call: `source` is the minified `startTrigger` the build wrote, given its global, the entry's URL, the base, the
 * root's id for an app other than the default one (else `null`), the files to preload once the page is idle, `app.crossOrigin` and
 * the chunk graph's URL, whose render walk it preloads too.
 */
export function startTriggerText(
  source: string,
  entry: string,
  baseURL: string,
  appId = DEFAULT_APP_ID,
  rootId?: string,
  prefetch: PrefetchFile[] = [],
  crossOrigin?: CrossOrigin | false,
  graph?: string,
): string {
  const root = scopedApp(appId) && rootId !== undefined ? jsonForScript(rootId) : "null"
  const cross = crossOrigin ? `,${jsonForScript(crossOrigin)}` : graph ? ",null" : ""
  const chunks = graph ? `,${jsonForScript(graph)}` : ""
  return `(${source})(${jsonForScript(appGlobal("_start", appId))},${jsonForScript(entry)},${jsonForScript(baseURL)},${root},${jsonForScript(prefetch)}${cross}${chunks})`
}

/** The early importer's call: `source` is the minified `earlyImport` the build wrote, given its global, the chunk graph's URL, the chunk prefix, the payload script's id and `app.crossOrigin`. */
export function earlyImportText(
  source: string,
  graph: string,
  appId = DEFAULT_APP_ID,
  crossOrigin?: CrossOrigin | false,
): string {
  const cross = crossOrigin ? `,${jsonForScript(crossOrigin)}` : ""
  return `(${source})(${jsonForScript(appGlobal("_import", appId))},${jsonForScript(graph)},${jsonForScript(chunkPrefix(appId))},${jsonForScript(payloadId(appId))}${cross})`
}

/** The holder's call: `source` is the minified `earlyTaps` the build wrote, given its global and the elements it holds taps for: the server's islands and the app root `rootId`, or on an island page the islands alone and the URL of the code that gives them back. */
export function earlyTapsText(source: string, appId: string, on: { rootId: string } | { replay: string }): string {
  const root = "rootId" in on ? `[id=${JSON.stringify(on.rootId)}],` : ""
  const replay = "replay" in on ? `,${jsonForScript(on.replay)}` : ""
  return `(${source})(${jsonForScript(appGlobal("_taps", appId))},${jsonForScript(`${root}${islandElement(appId)}[ssr]`)}${replay})`
}

/** The scripts that hold the visitor's taps until hydration (`earlyTapsText`), of a page and of an island page. */
export interface HeldTapsTexts {
  page: string
  islands: string | undefined
}

/** An inline classic script of `text`: the start trigger's, with the render keys of the page on screen as `data-hamur-render`, or the early importer's. */
export function startTriggerScript(text: string, nonce?: string, render?: string[]): string {
  const keys = render?.length ? ` data-hamur-render="${escapeHtml(JSON.stringify(render))}"` : ""
  return `<script${nonceAttr(nonce)}${keys}>${text}</script>`
}

export interface RootElement {
  tag: string
  attrs: Record<string, string>
}

export const DEFAULT_ROOT: RootElement = { tag: "div", attrs: {} }

function attributeList(attrs: Record<string, string>): string {
  return Object.entries(attrs)
    .map(([name, value]) => ` ${name}="${escapeHtml(value)}"`)
    .join("")
}

/** `<{app.rootTag} id="{app.rootId}" {app.rootAttrs}>`. */
export function rootOpen(rootId: string, { tag, attrs } = DEFAULT_ROOT): string {
  return `<${tag} id="${escapeHtml(rootId)}"${attributeList(attrs)}>`
}

export function documentStart(
  parts: RenderHtmlParts,
  rootId: string,
  root: RootElement = DEFAULT_ROOT,
  template?: DocumentTemplate,
  opening = rootOpen(rootId, root),
): string {
  if (template) {
    const html = template.htmlAttrs === undefined ? "" : `<html${mergeAttributes(template.htmlAttrs, parts.htmlAttrs)}>`
    return `${template.start}${html}${template.beforeHead}${parts.head.join("")}${template.afterHead}<body${mergeAttributes(template.bodyAttrs, parts.bodyAttrs)}>${template.beforeBody}${parts.bodyPrepend.join("")}${opening}`
  }
  const html = parts.htmlAttrs ? `<html ${parts.htmlAttrs}>` : "<html>"
  const body = parts.bodyAttrs ? `<body ${parts.bodyAttrs}>` : "<body>"
  return `<!DOCTYPE html>${html}<head>${parts.head.join("")}</head>${body}${parts.bodyPrepend.join("")}${opening}`
}

export interface TeleportElement {
  id: string
  tag: string
  attrs: Record<string, string>
}

export const DEFAULT_TELEPORT: TeleportElement = { id: "teleports", tag: "div", attrs: {} }

/** The `#<id>` entry after the app root, the `body` entry after the scripts; other targets are the library's to place on the client. Without `close`, the text stops before `documentClose`. */
export function documentEnd(
  parts: RenderHtmlParts,
  teleports?: Record<string, string>,
  { id, tag, attrs } = DEFAULT_TELEPORT,
  root: RootElement = DEFAULT_ROOT,
  template?: DocumentTemplate,
  close = true,
  late = "",
): string {
  const html = teleports?.[`#${id}`]
  const element = html === undefined ? "" : `<${tag} id="${escapeHtml(id)}"${attributeList(attrs)}>${html}</${tag}>`
  return `</${root.tag}>${element}${parts.bodyAppend.join("")}${late}${teleports?.body ?? ""}${close ? documentClose(template) : ""}`
}

/** The end of a document after its last body tag; the resolve scripts go before it. */
export function documentClose(template?: DocumentTemplate): string {
  return template ? template.end : "</body></html>"
}
