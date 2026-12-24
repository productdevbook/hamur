import type { ComponentChildren, Context } from "preact"
import { createContext } from "preact"
import type { AppContext, ErrorPageProps, ErrorStore, Head, State } from "hamur/app"
import type {
  FormStatusStore,
  NavigationState,
  RenderContext,
  RouteValue,
  RouterApi,
  RouterSource,
  LevelSource,
  RenderEntry,
  Activation,
  layoutOf,
} from "hamur/adapter"
import { DiagnosticError, islandHref } from "hamur/adapter"
import { HAMUR_E4401 } from "./diagnostics/HAMUR_E4401.ts"

export const RouteContext: Context<RouteValue | null> = createContext<RouteValue | null>(null)

export const RouterContext = createContext<RouterApi | RouterSource | null>(null)

/** `true` below a `"never"` lazy component, so its async data stays out of the payload. */
export const NeverHydratedContext = createContext(false)

export interface SearchStore {
  get(): RouteValue["search"]
  subscribe(listener: () => void): () => void
  router(): RouterApi | RouterSource
}

/** One store per app, so `useSearch(select)` reads the search without the route context that re-renders every reader. */
export const SearchContext = createContext<SearchStore | null>(null)

const searchStores = new WeakMap<
  object,
  { store: SearchStore; set(search: RouteValue["search"], router: RouterApi | RouterSource): void }
>()

export function searchStoreOf(
  app: object,
  search: RouteValue["search"],
  router: RouterApi | RouterSource,
): SearchStore {
  let entry = searchStores.get(app)
  if (!entry) {
    let current = search
    let currentRouter = router
    const listeners = new Set<() => void>()
    entry = {
      store: {
        get: () => current,
        router: () => currentRouter,
        subscribe: (listener) => (listeners.add(listener), () => void listeners.delete(listener)),
      },
      set(next, nextRouter) {
        currentRouter = nextRouter
        if (next === current) return
        current = next
        for (const listener of [...listeners]) listener()
      },
    }
    searchStores.set(app, entry)
  }
  entry.set(search, router)
  return entry.store
}

export const BaseURLContext = createContext("/")

export const HrefContext = createContext<RenderContext["href"]>(
  islandHref({ baseURL: "/" }, (name) => new DiagnosticError(HAMUR_E4401, { name: `Link to the route "${name}"` })),
)

export const EntryContext = createContext<string | null>(null)

/** What `useData(reads)` finds its level in: the whole tree of the page, also in a kept page and in a slot, and `payload.reads`. */
export const LevelsContext = createContext<Pick<LevelSource, "tree" | "reads"> | null>(null)

export interface ErrorSource {
  /** Set below an error page and in an island's root; any other page reads `initial` alone, as the navigator empties the store only after that page rendered. */
  store?: ErrorStore
  initial?: ErrorPageProps
}

export const ErrorContext = createContext<ErrorSource>({})

export const HeadContext = createContext<Head | null>(null)

export const StateContext = createContext<State | null>(null)

export const OutletContext = createContext<ComponentChildren>(null)

export const SlotsContext = createContext<{
  trees: NonNullable<RenderEntry["outlets"]>
  nodes: Record<string, ComponentChildren>
} | null>(null)

export const OutletValueContext = createContext<unknown>(undefined)

export const LayoutContext = createContext<ReturnType<typeof layoutOf> | null>(null)

/** `null` outside an app; `undefined` inside one when the page on screen is not a Markdown or MDX page. */
export const MarkdownPageContext: Context<RenderEntry["markdownPage"] | null> = createContext<
  RenderEntry["markdownPage"] | null
>(null)

export const ActivationContext = createContext<Activation | undefined>(undefined)

export interface NavigationSource {
  get(): NavigationState
  /** The same state without counting as a read of `pending`; a test double may leave it out. */
  peek?(): NavigationState
  subscribe(listener: () => void): () => void
}

export interface Submitted {
  /** The `{ id, instance?, value | failure | error }` of a no-JS post to a page. */
  handlerState?: unknown
}

export const SubmittedContext = createContext<Submitted>({})

export const FormStatusContext = createContext<FormStatusStore | null>(null)

export const AppContextContext = createContext<AppContext | null>(null)

export const NavigationContext = createContext<NavigationSource | null>(null)

/** The `href` of the `Link` whose children render, read by `useLinkStatus()`. */
export const LinkHrefContext = createContext<string | null>(null)
