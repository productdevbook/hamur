import type { IslandPayload, LoadIsland } from "../runtime/islands.ts"
import { appGlobal, payloadId } from "../shared/app-id.ts"
import { parse } from "../shared/serialize.ts"

/** What links a component's stylesheet reads of the chunk graph; a page's entry holds it, and an island page loads it with its graph. */
export type ChunkStyles = Pick<typeof import("../runtime/preload.ts"), "cssURL" | "integrityOf" | "loadGraph">

/** What a page's entries and the list of component files share without a chunk in common: a page that renders no document holds only this. */
interface DocumentBridge {
  /** The names the payload lists, whose stylesheets the document links. */
  names?: readonly string[]
  /** Set by the list, once a module with a renderer ran: loads the files of `names`, or nothing when each is loaded. It rejects with a file that fails; with `optional` it resolves without it, and tries no file that failed before; with `link` it links their stylesheets too, which the document does not. */
  load?: (names: readonly string[], optional?: boolean, link?: boolean) => Promise<void> | undefined
  styles?: () => ChunkStyles | Promise<ChunkStyles>
}

export const documentBridge = (): DocumentBridge =>
  ((globalThis as Record<string, unknown>)[appGlobal("_documents")] ??= {}) as DocumentBridge

/** The entries' step before they hydrate: keeps the names the payload lists, and loads their files when a loaded module made a list. */
export function startDocument(
  names: readonly string[] = [],
  styles?: DocumentBridge["styles"],
): Promise<void> | undefined {
  const bridge = documentBridge()
  if (styles) bridge.styles = styles
  bridge.names = names
  return bridge.load?.(names)
}

/** The files of the page's document, for a part that hydrates after its loader ran: `undefined` when it has nothing to wait on. It never rejects, as the part may render no document: a file that failed leaves its name unknown. */
export function documentReady(): Promise<void> | undefined {
  const { names, load } = documentBridge()
  return names && load?.(names, true)
}

/** `load`, whose chunk is handed over once the files of the page's documents loaded when the chunk made their list; the generated modules pass it only when the build has a component a document may name. */
export const documentLoad =
  (load: LoadIsland): LoadIsland =>
  (specifier) =>
    load(specifier).then((loaded) => documentReady()?.then(() => loaded) ?? loaded)

/** The same for an island page, whose payload names those files; `styles` loads its chunk graph. */
export function islandDocuments(load: LoadIsland, styles?: () => Promise<ChunkStyles>): LoadIsland {
  const text = document.getElementById(payloadId())?.textContent
  const { documentComponents } = (text ? parse(text) : {}) as IslandPayload
  startDocument(documentComponents, styles)?.catch(() => {})
  return documentLoad(load)
}

const rendered = /* @__PURE__ */ new WeakMap<object, Set<string>>()
const waits = /* @__PURE__ */ new WeakMap<object, Set<Promise<void>>>()

export function noteDocumentComponent(app: object, name: string): void {
  let names = rendered.get(app)
  if (!names) rendered.set(app, (names = new Set()))
  names.add(name)
}

/** The components the render of `app` took from files, sorted. */
export const renderedDocumentComponents = (app: object | undefined): string[] =>
  [...((app && rendered.get(app)) ?? [])].sort()

/** Makes the next pass of the render of `app` wait for `loading`. */
export function waitDocument(app: object, loading: Promise<void>): void {
  let pending = waits.get(app)
  if (!pending) waits.set(app, (pending = new Set()))
  pending.add(loading)
}

/** The files the renders of `app` since the last call wait on, `undefined` without any; it rejects with the error of one that did not load. */
export function documentsSettled(app: object): Promise<unknown> | undefined {
  const pending = waits.get(app)
  waits.delete(app)
  return pending && Promise.all(pending)
}
