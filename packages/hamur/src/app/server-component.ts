import { runtimeConfigOf, type AppContext } from "./app.ts"
import { buildHeaders, noteBuildHeader } from "./app-update.ts"
import type { Fetcher } from "./data.ts"
import { createError } from "./error.ts"
import { isSkewAnswer, reloadForSkew } from "./reload.ts"
import type { HeadInput } from "./head.ts"
import { trustedHTML, type TrustedHTML } from "./trusted.ts"
import { stringify } from "../shared/serialize.ts"
import { DiagnosticError } from "../shared/diagnostic-link.ts"

/** The endpoint of the server-only components, below `app.baseURL`. */
export const SERVER_COMPONENTS_PATH = "_hamur/components/"
/** A request whose URL would pass this many bytes goes as `POST`. */
export const PROPS_URL_LIMIT = 2048

/** What a client wrapper renders: the component's HTML for its `hamur-component` element, and the head its render pushed. */
export interface ServerComponentView {
  html: string | TrustedHTML
  head?: HeadInput
}

/**
 * The props of server-only component `name` as the serializer writes them, the same text on the server render and in
 * the browser; `children` set means the caller passed children or a default slot, which is refused. A prop the endpoint would refuse
 * (`parseServerComponentProps`) fails here too, named by the first key whose value makes the props unreadable.
 */
export function serverComponentProps(name: string, props: Record<string, unknown>, children = false): string {
  if (children) throw new DiagnosticError("HAMUR_E3065", `${name}.server takes no children; pass data as props`)
  return readablePropsText(
    props,
    (key) => new TypeError(`Prop ${JSON.stringify(key)} of ${name}.server cannot be serialized`),
  )
}

/** `props` as the serializer writes them when `parseServerComponentProps` reads the text back, else `refuse` of the first key that breaks it. */
export function readablePropsText(props: Record<string, unknown>, refuse: (key: string) => Error): string {
  const readable = (value: unknown): boolean => {
    try {
      return parseServerComponentProps(stringify(value, "props")) !== undefined
    } catch {
      return false
    }
  }
  if (readable(props)) return stringify(props, "props")
  const kept: Record<string, unknown> = {}
  for (const key of Object.keys(props)) {
    Object.defineProperty(kept, key, { value: props[key], enumerable: true, writable: true, configurable: true })
    if (!readable(kept)) throw refuse(key)
  }
  throw refuse(Object.keys(props).at(-1) ?? "")
}

const PROPS_DEPTH = 64
const refused = Symbol("refused")

/**
 * The props text the endpoint accepts, a plain object of JSON values, `undefined`, `NaN`, `±Infinity`, `-0`, `Date`, `URL`,
 * `Map` and `Set`, nested at most 64 deep. No back-reference (`$R`), so the value is a tree no larger than its text; no other tag
 * and no app reviver runs on it. `undefined` for any other text.
 */
export function parseServerComponentProps(text: string): Record<string, unknown> | undefined {
  const decode = (value: unknown, depth: number): unknown => {
    if (value === null || typeof value !== "object") return value
    if (depth > PROPS_DEPTH) throw refused
    const next = (item: unknown) => decode(item, depth + 1)
    if (!Array.isArray(value)) {
      const out: Record<string, unknown> = {}
      for (const key of Object.keys(value))
        Object.defineProperty(out, key, {
          value: next((value as Record<string, unknown>)[key]),
          enumerable: true,
          writable: true,
          configurable: true,
        })
      return out
    }
    const tag = value[0]
    if (typeof tag !== "string" || !tag.startsWith("$")) return value.map(next)
    switch (tag) {
      case "$A":
        return value.slice(1).map(next)
      case "$u":
        return undefined
      case "$N":
        return NaN
      case "$I":
        return Infinity
      case "$i":
        return -Infinity
      case "$z":
        return -0
      case "$D":
        if (value[1] !== null && typeof value[1] !== "number") throw refused
        return new Date(value[1] === null ? NaN : value[1])
      case "$U":
        if (typeof value[1] !== "string") throw refused
        return new URL(value[1])
      case "$M": {
        if (value.length % 2 !== 1) throw refused
        const map = new Map<unknown, unknown>()
        for (let i = 1; i < value.length; i += 2) map.set(next(value[i]), next(value[i + 1]))
        return map
      }
      case "$S":
        return new Set(value.slice(1).map(next))
      default:
        throw refused
    }
  }
  try {
    const props = decode(JSON.parse(text), 0)
    return typeof props === "object" && props !== null && Object.getPrototypeOf(props) === Object.prototype
      ? (props as Record<string, unknown>)
      : undefined
  } catch {
    return undefined
  }
}

const unread = new WeakMap<AppContext, ParentNode>()

/** At `start`, the root whose `hamur-component[uid]` elements hold the server HTML; read on the first take, so a page without server components never queries it. */
export function readServerHTML(app: AppContext, root: ParentNode): void {
  unread.set(app, root)
}

function serverHTMLUnder(root: ParentNode): Map<string, string[]> {
  const found = new Map<string, string[]>()
  for (const element of root.querySelectorAll("hamur-component[uid]")) {
    const uid = element.getAttribute("uid")!
    const list = found.get(uid)
    if (list) list.push(element.innerHTML)
    else found.set(uid, [element.innerHTML])
  }
  return found
}

const PAGE = "page:"
/** The attribute only a server-only page's `hamur-component` carries, by which the navigator finds it in a document. */
export const SERVER_PAGE_ATTRIBUTE = "data-hamur-page"

/** The attributes of a server-only component wrapper's element beside `name` and `uid`: `data-hamur-page` on a page's. */
export function serverComponentAttributes(name: string): Record<string, string> {
  return name.startsWith(PAGE) ? { [SERVER_PAGE_ATTRIBUTE]: "" } : {}
}

/** The server-only component name a server-only page renders under, `page:<route name>`. */
export function serverPageName(route: string): string {
  return `${PAGE}${route}`
}

const pages = new WeakMap<AppContext, Map<string, string>>()

/** The markup of server-only page `route` the navigator took from its document, which its wrapper renders. */
export function setServerPageHTML(app: AppContext, route: string, html: string): void {
  let shown = pages.get(app)
  if (!shown) pages.set(app, (shown = new Map()))
  shown.set(serverPageName(route), html)
}

/**
 * The server HTML of the wrapper with this `uid`, once per element of that `uid` in document order: a wrapper mounted after the
 * list is empty fetches its HTML. A server-only page (`name`
 * `page:<route>`) takes the markup its last document gave, every time it mounts, and never fetches.
 */
export function takeServerHTML(app: AppContext, uid: string, name?: string): string | TrustedHTML | undefined {
  const root = unread.get(app)
  if (root) {
    unread.delete(app)
    app.serverHTML = serverHTMLUnder(root)
  }
  const page = name?.startsWith(PAGE) ? pages.get(app)?.get(name) : undefined
  if (page !== undefined) return trustedHTML(page)
  const html = app.serverHTML?.get(uid)?.shift()
  if (html === undefined) return undefined
  if (name?.startsWith(PAGE)) setServerPageHTML(app, name.slice(PAGE.length), html)
  return trustedHTML(html)
}

/**
 * The markup of server-only page `route` in the document at `url`, fetched as a load would (server middleware, route
 * rules and middleware, the page's `load`, the caches of its URL): the `hamur-component[data-hamur-page]` of that name outside
 * `noscript` and any other page element. `undefined` when the answer is not that page's document (a redirect, which is not
 * followed, an error status, another page), so the navigator loads the document instead.
 */
export async function fetchServerPage(
  url: string,
  route: string,
  signal?: AbortSignal,
  fetcher: Fetcher = (input, init) => globalThis.fetch(input, init),
): Promise<string | undefined> {
  const response = await fetcher(url, { headers: { accept: "text/html" }, redirect: "manual", signal })
  if (
    response.type === "opaqueredirect" ||
    response.redirected ||
    !response.ok ||
    !/^\s*text\/html\b/i.test(response.headers.get("content-type") ?? "")
  )
    return undefined
  const parsed = new DOMParser().parseFromString(trustedHTML(await response.text()) as string, "text/html")
  const name = serverPageName(route)
  for (const element of parsed.querySelectorAll(`hamur-component[${SERVER_PAGE_ATTRIBUTE}]`)) {
    if (
      element.getAttribute("name") === name &&
      !element.parentElement?.closest(`noscript, hamur-component[${SERVER_PAGE_ATTRIBUTE}]`)
    )
      return element.innerHTML
  }
  return undefined
}

/** Writes server HTML into a wrapper element through the Trusted Types policy; for a client that has no child nodes of its own to patch. */
export function setServerHTML(node: Element, html: string | TrustedHTML): void {
  node.innerHTML = trustedHTML(String(html)) as string
}

/** Empty HTML through the Trusted Types policy, for a library that assigns `dangerouslySetInnerHTML` to a new element itself. */
export function emptyServerHTML(): string | TrustedHTML {
  return trustedHTML("")
}

const added = new WeakMap<AppContext, Set<string>>()

function addStylesheet(app: AppContext, href: string): void {
  let hrefs = added.get(app)
  if (!hrefs) added.set(app, (hrefs = new Set()))
  if (hrefs.has(href)) return
  hrefs.add(href)
  if (
    [...document.querySelectorAll('link[rel="stylesheet"], style[data-hamur-href]')].some(
      (sheet) => (sheet.getAttribute("href") ?? sheet.getAttribute("data-hamur-href")) === href,
    )
  )
    return
  const link = document.createElement("link")
  link.rel = "stylesheet"
  link.href = href
  document.head.append(link)
}

/**
 * `GET <baseURL>_hamur/components/<name>?props=<props>`, or a `POST` with `props` as the body when that URL passes 2048
 * bytes; adds each stylesheet of the answer once. A failed answer rejects with its status.
 */
export async function fetchServerComponent(
  app: AppContext,
  name: string,
  props: string,
  signal?: AbortSignal,
): Promise<ServerComponentView> {
  if (name.startsWith(PAGE))
    throw createError({
      status: 500,
      message: `The server-only page ${name.slice(PAGE.length)} has no server markup; a route rule turned its server render off for this URL`,
    })
  const path = `${runtimeConfigOf(app).app.baseURL}${SERVER_COMPONENTS_PATH}${encodeURIComponent(name)}`
  const url = `${path}?props=${encodeURIComponent(props)}`
  const accept = { accept: "application/json", ...buildHeaders() }
  const response =
    url.length > PROPS_URL_LIMIT
      ? await fetch(path, {
          method: "POST",
          headers: { ...accept, "content-type": "application/json" },
          body: props,
          signal,
        })
      : await fetch(url, { headers: accept, signal })
  return serverViewOf(app, response)
}

/**
 * The `{ html, css, head? }` answer of `/_hamur/components/` or `/_hamur/islands/`, each stylesheet added once; a failed answer rejects
 * with its status, and the 409 of version skew reloads the page.
 */
export async function serverViewOf(app: AppContext, response: Response): Promise<ServerComponentView> {
  noteBuildHeader(response)
  if (!response.ok) {
    const body = (await response.json().catch(() => undefined)) as { message?: unknown } | undefined
    if (isSkewAnswer(response, body)) return reloadForSkew()
    throw createError({
      status: response.status,
      ...(typeof body?.message === "string" ? { message: body.message } : {}),
    })
  }
  const answer = (await response.json()) as { html: string; css?: string[]; head?: HeadInput }
  for (const href of answer.css ?? []) addStylesheet(app, href)
  return { html: trustedHTML(answer.html), ...(answer.head ? { head: answer.head } : {}) }
}
