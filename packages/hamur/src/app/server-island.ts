import { runtimeConfigOf, type AppContext } from "./app.ts"
import { buildHeaders } from "./app-update.ts"
import { logClient } from "./client-log.ts"
import { headOf, type HeadEntry, type HeadInput } from "./head.ts"
import { PROPS_URL_LIMIT, readablePropsText, serverViewOf, type ServerComponentView } from "./server-component.ts"
import { setServerHTML } from "./server-html.ts"
import { DiagnosticError } from "../shared/diagnostic-link.ts"
import { HAMUR_E3069 } from "../shared/diagnostics/client/HAMUR_E3069.ts"

/** The element around a server island's fallback, whose children the core replaces with the island's HTML. */
export const SERVER_ISLAND_ELEMENT = "hamur-server-island"

/** The endpoint of the server islands, below `app.baseURL`. */
export const SERVER_ISLANDS_PATH = "_hamur/islands/"

/** One server island of a render: its `uid` and the attributes of its element (`name`, `uid`, and `p`, the sealed props, when it has props). */
export interface ServerIslandRender {
  uid: string
  attributes: Promise<Record<string, string>>
}

/** What the server gives a render: the build's server islands and the seal of one island's props text. */
export interface ServerIslandsOptions {
  names: ReadonlySet<string>
  seal(name: string, text: string): Promise<string>
  /** Called with each island's name as the render writes it, before its props are sealed. */
  onRender?(name: string): void
}

interface ServerIslandPage extends ServerIslandsOptions {
  uids: Map<string, string>
  rendered: Map<string, ServerIslandRender>
  used: string[]
}

const pages = new WeakMap<AppContext, ServerIslandPage>()

/** The render of `app` may write the server islands of `options.names`. */
export function beginServerIslands(app: AppContext, options: ServerIslandsOptions): void {
  pages.set(app, { ...options, uids: new Map(), rendered: new Map(), used: [] })
}

/** The names of the server islands the render of `app` wrote, each once, in render order. */
export function renderedServerIslands(app: AppContext): string[] {
  return pages.get(app)?.used ?? []
}

/** The server islands the render of `app` wrote, as the holes of a shell: each `uid` once, with the `name` and sealed props of its last render. */
export async function serverIslandHoles(
  app: AppContext,
): Promise<Array<{ kind: "server-island"; uid: string; name: string; p?: string }>> {
  const byUid = new Map<string, ServerIslandRender>()
  for (const island of pages.get(app)?.rendered.values() ?? []) byUid.set(island.uid, island)
  return Promise.all(
    [...byUid.values()].map(async ({ uid, attributes }) => {
      const { name = "", p } = await attributes
      return { kind: "server-island" as const, uid, name, ...(p === undefined ? {} : { p }) }
    }),
  )
}

/** The attribute of the `<template>` a shell answer streams with the HTML of the server island whose element has that `uid`; its `name` attribute is the island's. */
export const SERVER_ISLAND_HOLE = "data-hamur-island"

/** The templates a shell answer streamed; only a child of `<body>` counts, which the page's own markup never is. */
const holes = (): HTMLTemplateElement[] =>
  Array.from(document.body?.children ?? []).filter(
    (child): child is HTMLTemplateElement =>
      child instanceof HTMLTemplateElement && child.hasAttribute(SERVER_ISLAND_HOLE),
  )

/** The template of the server island `name` with `uid` that a shell answer streamed, taken out of the document. */
function takeHole(name: string, uid: string): HTMLTemplateElement | undefined {
  const hole = holes().find(
    (child) => child.getAttribute(SERVER_ISLAND_HOLE) === uid && child.getAttribute("name") === name,
  )
  hole?.remove()
  return hole
}

/**
 * The props of server island `name` as the serializer writes them, the text the endpoint reads; a prop its reader would
 * refuse throws `Prop "<key>" of server island <Name> cannot be serialized`. A client render sends this text as `props`.
 */
export function serverIslandProps(name: string, props: Record<string, unknown>): string {
  return readablePropsText(
    props,
    (key) => new TypeError(`Prop ${JSON.stringify(key)} of server island ${name} cannot be serialized`),
  )
}

/**
 * Server island `name` with `props` in the server render of `app`, `id` the library's own stable id of the `ServerIsland`, so a
 * render pass that runs it again gets the same `uid` (`s<n>` in render order) and the same seal. `p` is the props text sealed with the
 * app key under the purpose `hamur-island:<Name>`, bound to the build; no props, no `p`.
 */
export function renderServerIsland(
  app: AppContext,
  id: string,
  name: string,
  props: Record<string, unknown> = {},
): ServerIslandRender {
  const page = pages.get(app)
  if (!page?.names.has(name)) throw new DiagnosticError(HAMUR_E3069, { name })
  const text = Object.keys(props).length ? serverIslandProps(name, props) : undefined
  const uid = page.uids.get(id) ?? `s${page.uids.size}`
  page.uids.set(id, uid)
  const key = `${uid}\0${name}\0${text ?? ""}`
  const cached = page.rendered.get(key)
  if (cached) return cached
  if (!page.used.includes(name)) page.used.push(name)
  page.onRender?.(name)
  const attributes =
    text === undefined ? Promise.resolve({ name, uid }) : page.seal(name, text).then((p) => ({ name, uid, p }))
  attributes.catch(() => {})
  const island = { uid, attributes }
  page.rendered.set(key, island)
  return island
}

/** What a request sends: the sealed props of a server render, or the props text of a client render. */
export type ServerIslandInput = { p: string } | { props: string } | Record<string, never>

/**
 * `GET <baseURL>_hamur/islands/<name>?p=<sealed>` (or `?props=<text>`), or a `POST` of the same fields as JSON when that URL
 * passes 2048 bytes; adds each stylesheet of the answer once. A failed answer rejects with its status.
 */
export async function fetchServerIsland(
  app: AppContext,
  name: string,
  input: ServerIslandInput,
  signal?: AbortSignal,
): Promise<ServerComponentView> {
  const path = `${runtimeConfigOf(app).app.baseURL}${SERVER_ISLANDS_PATH}${encodeURIComponent(name)}`
  const query = new URLSearchParams(input as Record<string, string>).toString()
  const url = query ? `${path}?${query}` : path
  const accept = { accept: "application/json", ...buildHeaders() }
  const response =
    url.length > PROPS_URL_LIMIT
      ? await fetch(path, {
          method: "POST",
          headers: { ...accept, "content-type": "application/json" },
          body: JSON.stringify(input),
          signal,
        })
      : await fetch(url, { headers: accept, signal })
  return serverViewOf(app, response)
}

const inputOf = (el: Element): ServerIslandInput => {
  const p = el.getAttribute("p")
  if (p !== null) return { p }
  const props = el.getAttribute("props")
  return props === null ? {} : { props }
}

/**
 * Defines `<hamur-server-island>`. Each element, once `ready` settled (the page hydrated) and the document's `DOMContentLoaded`
 * fired, takes the HTML of the template a shell answer streamed for its `name` and `uid`, or else requests its island once and replaces its children
 * with the answer's HTML through the Trusted Types policy, so no library hydrates or renders it; the answer's head stays while the
 * element is in the document. A changed `name`, `p` or `props` requests again; a failed request keeps the fallback and is logged.
 */
export function startServerIslands(app: AppContext, ready: Promise<unknown> = Promise.resolve()): void {
  if (customElements.get(SERVER_ISLAND_ELEMENT)) return
  const loaded = new Promise<void>((resolve) => {
    if (document.readyState !== "loading") resolve()
    else document.addEventListener("DOMContentLoaded", () => resolve(), { once: true })
  })
  const after = Promise.all([ready.catch(() => {}), loaded])
  class HamurServerIsland extends HTMLElement {
    static observedAttributes = ["name", "p", "props"]
    #started = false
    #shown = false
    #request: AbortController | undefined
    #head: HeadInput | undefined
    #entry: HeadEntry | undefined

    connectedCallback(): void {
      if (!this.#shown) return this.#swap()
      if (this.#head && !this.#entry) this.#entry = headOf(app).push(this.#head)
    }

    disconnectedCallback(): void {
      this.#request?.abort()
      this.#entry?.dispose()
      this.#entry = undefined
    }

    attributeChangedCallback(_name: string, before: string | null, now: string | null): void {
      if (!this.#started || before === now) return
      if (this.isConnected) this.#swap()
      else this.#shown = false
    }

    #swap(): void {
      this.#started = true
      this.#shown = false
      this.#request?.abort()
      const request = (this.#request = new AbortController())
      const name = this.getAttribute("name")
      if (!name) return
      const input = inputOf(this)
      const uid = this.getAttribute("uid")
      void after
        .then(() => {
          const hole = uid === null || request.signal.aborted ? undefined : takeHole(name, uid)
          if (!hole) return fetchServerIsland(app, name, input, request.signal)
          setServerHTML(this, hole.innerHTML)
          this.#shown = true
          return undefined
        })
        .then((view) => {
          if (!view || request.signal.aborted) return
          setServerHTML(this, view.html)
          this.#shown = true
          this.#entry?.dispose()
          this.#head = view.head
          this.#entry = view.head && headOf(app).push(view.head)
        })
        .catch((error: unknown) => {
          if (!request.signal.aborted) logClient("error", error)
        })
    }
  }
  customElements.define(SERVER_ISLAND_ELEMENT, HamurServerIsland)
  void after.then(() => {
    for (const hole of holes()) hole.remove()
  })
}
