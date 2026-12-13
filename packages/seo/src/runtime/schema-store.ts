import { siteConfigOf, canonicalURL } from "hamur/adapter"
import type { AppContext, HeadEntry } from "hamur/app"
import type { ResolvedConfig } from "hamur"
import { buildGraph } from "../schema/graph.ts"
import type { IdentityNode, SchemaNode } from "../schema.ts"
import { DiagnosticError } from "hamur/adapter"
import { HAMUR_E6414 } from "hamur/diagnostics/seo/HAMUR_E6414"
import { HAMUR_E6415 } from "hamur/diagnostics/seo/HAMUR_E6415"

export interface SchemaOrgRuntime {
  enabled: boolean
  identity: IdentityNode | null
  baseURL: string
  trailingSlash: ResolvedConfig["app"]["trailingSlash"]
  /** Route name → the string-literal `meta.title` of its page, read at build. */
  titles: Record<string, string>
}

export interface SchemaPage {
  pathname: string
  search: string
}

export interface SchemaStore {
  /** Replaces the nodes of the call `key`; the first `set` of a key fixes its place in the graph. */
  set(key: unknown, nodes: SchemaNode[]): void
  remove(key: unknown): void
  clear(): void
  setPage(page: SchemaPage): void
  readonly titles: Record<string, string>
  /** `app.baseURL` without its trailing slash. */
  readonly base: string
  /** The canonical URL of an app path below `app.baseURL`, `undefined` without `site.url`. */
  urlOf(path: string): string | undefined
  /** Rebuilds the graph and patches the plugin's one head entry. */
  sync(): void
}

const dev = (): boolean => (import.meta as { dev?: boolean }).dev === true
const browser = typeof document !== "undefined"
const warned = new Set<string>()

function warnOnce(message: string): void {
  if (!dev() || warned.has(message)) return
  warned.add(message)
  console.warn(message)
}

export function createSchemaStore(app: AppContext, options: SchemaOrgRuntime, initial: SchemaPage): SchemaStore {
  const calls = new Map<unknown, { text: string; nodes: SchemaNode[] }>()
  let page = initial
  let entry: HeadEntry | undefined
  let applying = false

  const graph = () => {
    const site = siteConfigOf(app)
    if (site.url === undefined) {
      warnOnce("[seo] schema.org needs site.url for @id URLs; no graph is written")
      return undefined
    }
    if (app.error?.get()) return undefined
    const pageURL = canonicalURL(site, { baseURL: options.baseURL, trailingSlash: options.trailingSlash, ...page })!
    return buildGraph({
      siteURL: site.url,
      baseURL: options.baseURL,
      pageURL,
      ...(site.name === undefined ? {} : { name: site.name }),
      ...(site.description === undefined ? {} : { description: site.description }),
      ...(options.identity ? { identity: options.identity } : {}),
      nodes: [...calls.values()].flatMap((call) => call.nodes),
    })
  }

  const store: SchemaStore = {
    titles: options.titles,
    base: options.baseURL.replace(/\/+$/, ""),
    urlOf: (path) =>
      canonicalURL(siteConfigOf(app), {
        baseURL: options.baseURL,
        trailingSlash: options.trailingSlash,
        pathname: `${options.baseURL.replace(/\/+$/, "")}${path}`,
        search: "",
      }),
    set(key, nodes) {
      if (!options.enabled) {
        if (nodes.length === 0) return
        warnOnce("[seo] useSchemaOrg is called but seo.schemaOrg is false; no schema.org graph is written")
        return
      }
      const text = JSON.stringify(nodes)
      if (calls.get(key)?.text === text) return
      calls.set(key, { text, nodes })
      store.sync()
    },
    remove(key) {
      if (calls.delete(key)) store.sync()
    },
    clear() {
      if (calls.size) {
        calls.clear()
        store.sync()
      }
    },
    setPage(next) {
      page = next
      store.sync()
    },
    sync() {
      const next = options.enabled ? graph() : undefined
      if (!next) {
        entry?.dispose()
        entry = undefined
      } else if (entry) entry.patch({ jsonLd: next })
      else entry = app.head.push({ jsonLd: next }, { layer: "plugin" })
      if (browser && !applying) {
        applying = true
        queueMicrotask(() => {
          applying = false
          app.head.apply()
        })
      }
    },
  }
  return store
}

const stores = new WeakMap<object, SchemaStore>()

export function setSchemaStore(app: AppContext, store: SchemaStore): void {
  stores.set(app, store)
}

export function schemaStoreOf(app: AppContext): SchemaStore {
  const store = stores.get(app)
  if (!store) throw new DiagnosticError(HAMUR_E6414, {})
  return store
}

export const nodeList = (nodes: SchemaNode | SchemaNode[]): SchemaNode[] => (Array.isArray(nodes) ? nodes : [nodes])

/** The app of a `useSchemaOrg` call, with the message of `useHead` when there is none. */
export function appOfCall(useApp: () => AppContext): AppContext {
  try {
    return useApp()
  } catch {
    throw new DiagnosticError(HAMUR_E6415, {})
  }
}
