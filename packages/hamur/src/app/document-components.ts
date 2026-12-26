/// <reference path="./document-files.d.ts" />
import type { MdNode, MdRoot } from "../markdown/ast.ts"
import { childrenOf } from "../markdown/ast.ts"
import { isMarkdownComponent, isMarkdownNode, markdownNodes } from "../markdown/nodes.ts"
import { forgetUnresolved, warnUnresolved } from "../markdown/view.ts"
import { DiagnosticError } from "../shared/diagnostic-link.ts"
import { HAMUR_E3080 } from "../shared/diagnostics/client/HAMUR_E3080.ts"
import type { AppContext } from "./app.ts"
import { isChunkError } from "./chunk.ts"
import { logClient } from "./client-log.ts"
import { documentBridge, noteDocumentComponent, waitDocument } from "./document-names.ts"

/** `#hamur/markdown-components`. */
export type DocumentFiles = Readonly<Record<string, () => Promise<{ default: unknown }>>>

export interface DocumentComponents<Component> {
  /** The components given and, by name, each loaded file the document names. */
  components: Record<string, Component>
  /** Set while a file it names loads; the same promise for the same document until it settles. */
  loading?: Promise<void>
}

type DocumentValue = MdNode | MdNode[] | { ast: MdRoot }

interface DocumentLoad {
  loading: Promise<void>
  /** The files it loads. */
  names: ReadonlySet<string>
  documents: Set<string>
}

/** What was loaded from one list; a render that started before a new list came finishes with its own. */
interface ListState {
  loaded: Map<string, unknown>
  files: Map<string, Promise<void>>
  /** By the files a document names, loaded or not, so a document keeps its promise while some of them settle. */
  loads: Map<string, DocumentLoad>
  /** The browser's failed names, with the documents that show them as unknown; none yet when the payload named the file. */
  failed: Map<string, Set<string>>
  /** The browser's names whose stylesheet did not load. */
  unstyled: Set<string>
  watching: boolean
}

const states = /* @__PURE__ */ new WeakMap<DocumentFiles, ListState>()

function stateOf(list: DocumentFiles): ListState {
  let state = states.get(list)
  if (!state)
    states.set(
      list,
      (state = {
        loaded: new Map(),
        files: new Map(),
        loads: new Map(),
        failed: new Map(),
        unstyled: new Set(),
        watching: false,
      }),
    )
  return state
}

let current: DocumentFiles | undefined
/** The files that failed in a server render, by its app: the passes after it throw the error instead of loading them again. */
const failures = /* @__PURE__ */ new WeakMap<AppContext, Map<string, unknown>>()

const inBrowser = () => typeof document !== "undefined"

/** Makes `files` the list this app loads from and returns it; the `./markdown` module of an adapter calls it once, marked pure. */
export function documentFiles(list: DocumentFiles): DocumentFiles {
  // The build freezes the empty list it gives the adapter of an island library, whose islands share the page with the app's own list.
  if (Object.isFrozen(list)) return list
  if (list !== current) {
    current = list
    forgetUnresolved()
  }
  if (inBrowser()) documentBridge().load = (names, optional, link) => loadNamed(list, names, optional, link)
  return list
}

/** The files a payload names; the document that holds the payload links their stylesheets, a payload file read by a navigation needs `link`. */
function loadNamed(
  list: DocumentFiles,
  names: readonly string[],
  optional?: boolean,
  link = false,
): Promise<void> | undefined {
  const { loaded, failed } = stateOf(list)
  const missing = names.filter(
    (name) => Object.hasOwn(list, name) && !loaded.has(name) && !(optional && failed.has(name)),
  )
  if (!missing.length) return undefined
  return Promise.all(
    missing.map((name) =>
      loadFile(list, name, !link).catch((error: unknown) => {
        const first = !failed.has(name)
        if (first) failed.set(name, new Set())
        if (!optional) throw error
        if (first) report(error)
      }),
    ),
  ).then(() => {})
}

/**
 * The components `value` renders with: an own key of `given` that is not `undefined`, else the file of its name in `files`.
 * `loading` is set while one of those files loads; the document is rendered once it settled. `given: false` looks up none.
 */
export function documentComponents<Component>(
  app: AppContext | undefined,
  value: DocumentValue,
  files: DocumentFiles,
  given: Readonly<Record<string, Component>> | false | undefined,
): DocumentComponents<Component> {
  const components: Record<string, Component> = {}
  if (given === false) return { components }
  for (const [name, component] of Object.entries(given ?? {})) if (component !== undefined) components[name] = component
  const state = stateOf(files)
  const { loaded, failed } = state
  const failedHere = app && failures.get(app)
  const named: string[] = []
  const missing: string[] = []
  for (const name of documentNames(value)) {
    if (Object.hasOwn(components, name)) continue
    if (Object.hasOwn(files, name)) named.push(name)
    if (!Object.hasOwn(files, name)) {
      if (import.meta.dev !== false)
        warnUnresolved(
          name,
          Object.isFrozen(files)
            ? ": pass it in components"
            : `: add app/components/content/${pascalCase(name)}.<ext>, or pass it in components`,
        )
    } else if (loaded.has(name)) {
      components[name] = loaded.get(name) as Component
      if (app && !inBrowser()) noteDocumentComponent(app, name)
      if (state.unstyled.has(name)) void loadStyled(state.unstyled, name, () => {})
    } else if (failedHere?.has(name)) throw failedHere.get(name)
    else if (failed.has(name) && gaveUp(state, name, value)) watchPages(state, app)
    else missing.push(name)
  }
  if (!missing.length) return { components }
  const loading = loadAll(files, named, missing, value)
  if (app && !inBrowser()) {
    waitDocument(app, loading)
    for (const name of missing) loadFile(files, name).catch((error: unknown) => noteFailure(app, name, error))
  }
  return { components, loading }
}

function noteFailure(app: AppContext, name: string, error: unknown): void {
  let errors = failures.get(app)
  if (!errors) failures.set(app, (errors = new Map()))
  errors.set(name, error)
}

/** Loads the files `value` names, so that it renders at once; resolves at once while no module made a list. */
export function loadDocument(value: DocumentValue): Promise<void> {
  const list = current
  if (!list) return Promise.resolve()
  const state = stateOf(list)
  const { loaded, failed } = state
  const named = [...documentNames(value)].filter((name) => Object.hasOwn(list, name))
  const missing = named.filter((name) => !loaded.has(name) && !(failed.has(name) && gaveUp(state, name, value)))
  return missing.length ? loadAll(list, named, missing, value) : Promise.resolve()
}

/** The component names of the document, slots included. */
function documentNames(value: DocumentValue): Set<string> {
  const names = new Set<string>()
  const visit = (node: MdNode): void => {
    if (typeof node === "string") return
    if (isMarkdownComponent(node[0])) names.add(node[0])
    for (const child of childrenOf(node)) if (isMarkdownNode(child)) visit(child)
  }
  markdownNodes(value).forEach(visit)
  return names
}

const pascalCase = (name: string): string =>
  name.replace(/(?:^|-)([a-z\d])/g, (_, letter: string) => letter.toUpperCase())

const documentKey = (value: DocumentValue): string => JSON.stringify(markdownNodes(value))

/** Whether `value` renders the failed `name` as an unknown one; another document tries its file again. */
function gaveUp({ failed }: ListState, name: string, value: DocumentValue): boolean {
  const documents = failed.get(name)!
  const key = documentKey(value)
  if (!documents.size) documents.add(key)
  return documents.has(key)
}

/** The next page tries every failed file again, the same document included. */
function watchPages(state: ListState, app: AppContext | undefined): void {
  if (state.watching || !app?.hooks) return
  state.watching = true
  app.hooks.hookOnce("page:start", () => {
    state.watching = false
    state.failed.clear()
  })
}

/** Loads `missing`, those of the files `named` by a document that are not there. On the server a failed file rejects; in the browser it is reported, and the document renders without it. */
function loadAll(list: DocumentFiles, named: string[], missing: string[], value: DocumentValue): Promise<void> {
  const { loads, failed } = stateOf(list)
  const key = named.toSorted().join()
  let load = loads.get(key)
  if (!load || missing.some((name) => !load!.names.has(name))) {
    const documents = new Set<string>()
    const names = new Set(missing)
    const forget = () => void (loads.get(key)?.names === names && loads.delete(key))
    const loading = Promise.all(
      missing.map((name) => {
        const file = loadFile(list, name)
        return inBrowser()
          ? file.catch((error: unknown) => {
              failed.set(name, new Set([...(failed.get(name) ?? []), ...documents]))
              report(error)
            })
          : file
      }),
    ).then(forget, (error: unknown) => {
      forget()
      throw error
    })
    loading.catch(() => {})
    loads.set(key, (load = { loading, names, documents }))
  }
  if (inBrowser()) load.documents.add(documentKey(value))
  return load.loading
}

function report(error: unknown): void {
  // A chunk error is reported by the import itself, as `app:chunkError`.
  if (!isChunkError(error)) logClient("error", error)
}

function loadFile(list: DocumentFiles, name: string, linked = false): Promise<void> {
  const { loaded, files, failed, unstyled } = stateOf(list)
  let file = files.get(name)
  if (!file) {
    const load = list[name]!
    const module = linked || !inBrowser() ? load() : loadStyled(unstyled, name, load)
    const own = module.then(
      (exports) => {
        if (files.get(name) === own) files.delete(name)
        if (exports.default === undefined)
          throw new DiagnosticError(HAMUR_E3080, {
            file: (load as { file?: string }).file ?? `app/components/content/${pascalCase(name)}.<ext>`,
          })
        loaded.set(name, exports.default)
        failed.delete(name)
      },
      (error: unknown) => {
        if (files.get(name) === own) files.delete(name)
        throw error
      },
    )
    files.set(name, (file = own))
  }
  return file
}

const SHEETS = 'link[rel="stylesheet"], style[data-hamur-href]'
const PAGE_KEY = /^(?:route|error|not-found|outlet-not-found|template|pending)\//
const sheetURL = (sheet: Element) => sheet.getAttribute("href") ?? sheet.getAttribute("data-hamur-href") ?? ""
/** Of each link made here, whether its stylesheet failed. */
const styles = /* @__PURE__ */ new WeakMap<Element, Promise<boolean>>()

/** The component's stylesheet linked and `load` run beside it; settles once both did. A stylesheet that failed is linked again by the next use. */
async function loadStyled<T>(unstyled: Set<string>, name: string, load: () => T | Promise<T>): Promise<T> {
  unstyled.delete(name)
  // Without the chunk graph the import fails with its error.
  const link = await linkStyle(name).catch((): undefined => void unstyled.add(name))
  const [module, failed] = await Promise.all([load(), link && styles.get(link)])
  if (failed) unstyled.add(name)
  return module
}

/** Links the stylesheet of component `name` after the layouts' and in front of every page's, as the document does; `undefined` without one. */
async function linkStyle(name: string): Promise<Element | undefined> {
  const { cssURL, integrityOf, loadGraph } = (await documentBridge().styles?.()) ?? {}
  const url = await cssURL?.(`component/${name}`)
  if (url === undefined || !loadGraph) return undefined
  const { graph, folder, query } = await loadGraph()
  const pages = new Set<number>()
  const others = new Set<number>()
  for (const [key, at] of Object.entries(graph.css))
    if (PAGE_KEY.test(key)) pages.add(at)
    else if (!key.startsWith("component/")) others.add(at)
  const pageURLs = new Set(
    [...pages].filter((at) => !others.has(at)).map((at) => `${folder}${graph.styles[at]}.css${query}`),
  )
  const sheets = Array.from(document.querySelectorAll(SHEETS))
  const existing = sheets.find((sheet) => sheetURL(sheet) === url)
  if (existing) {
    // A page's own stylesheet with the same content: it now belongs to the component too, so no navigation removes it.
    existing.setAttribute("data-hamur-component", "")
    return existing
  }
  const link = document.createElement("link")
  link.rel = "stylesheet"
  link.href = url
  link.setAttribute("data-hamur-component", "")
  const { nonce } = document.querySelector<HTMLMetaElement>('meta[property="csp-nonce"]') ?? {}
  const crossOrigin = document.querySelector('script[type="module"][crossorigin]')?.getAttribute("crossorigin")
  const integrity = integrityOf?.(url)
  if (nonce) link.nonce = nonce
  if (integrity) link.setAttribute("integrity", integrity)
  if (crossOrigin != null) link.setAttribute("crossorigin", crossOrigin)
  styles.set(
    link,
    new Promise((resolve) => {
      link.addEventListener("load", () => resolve(false), { once: true })
      link.addEventListener(
        "error",
        () => {
          logClient("error", `[hamur] The stylesheet ${url} did not load.`)
          link.remove()
          resolve(true)
        },
        { once: true },
      )
    }),
  )
  const page = sheets.find((sheet) => pageURLs.has(sheetURL(sheet)))
  const last = sheets.findLast(
    (sheet) => sheet.hasAttribute("data-hamur-css") || sheet.hasAttribute("data-hamur-component"),
  )
  if (page) page.before(link)
  else if (last) last.after(link)
  else document.head.append(link)
  return link
}
