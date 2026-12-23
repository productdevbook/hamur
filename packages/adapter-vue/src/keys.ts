import type { ComputedRef, InjectionKey, ShallowRef, Slot, VNode } from "vue"
import type { AppContext, ErrorPageProps, ErrorStore, Head, RouteLocation, State } from "hamur/app"
import type {
  FormStatusStore,
  NavigationState,
  RenderContext,
  RenderEntry,
  RenderTree,
  RouteValue,
  RouterApi,
  RouterSource,
  layoutOf,
} from "hamur/adapter"
import { DiagnosticError, islandHref } from "hamur/adapter"
import { HAMUR_E4104 } from "./diagnostics/HAMUR_E4104.ts"

export const RouteKey: InjectionKey<RouteValue> = Symbol("hamur-route")
export const RouterKey: InjectionKey<RouterApi | RouterSource> = Symbol("hamur-router")
/** Provided as `true` below a `"never"` lazy component, so its async data stays out of the payload. */
export const NeverHydratedKey: InjectionKey<boolean> = Symbol("hamur-never-hydrated")
export const BaseURLKey: InjectionKey<string> = Symbol("hamur-base-url")
export const HrefKey: InjectionKey<RenderContext["href"]> = Symbol("hamur-href")
export const EntryKey: InjectionKey<() => string> = Symbol("hamur-entry")
/** The whole tree of the page, also in a kept page and in a slot. */
export const TreeKey: InjectionKey<ShallowRef<RenderTree>> = Symbol("hamur-tree")
/** `payload.reads`: the values of `useData(reads)` by the id of the level. */
export const ReadsKey: InjectionKey<ShallowRef<Record<string, unknown> | undefined>> = Symbol("hamur-reads")
export interface ErrorSource {
  /** Set below an error page and in an island's root; any other page reads `shown` alone, as the navigator empties the store only after that page rendered. */
  readonly store?: ErrorStore
  /** The error of the tree on screen. */
  readonly shown: ShallowRef<ErrorPageProps | undefined>
}

export const ErrorKey: InjectionKey<ErrorSource> = Symbol("hamur-error")
export const HeadKey: InjectionKey<Head> = Symbol("hamur-head")
export const HeadPatchesKey: InjectionKey<Array<() => void>> = Symbol("hamur-head-patches")
/** The component files the documents of a server render wait on. */
export const DocumentWaitsKey: InjectionKey<Array<Promise<void>>> = Symbol("hamur-document-waits")
export const StateKey: InjectionKey<State> = Symbol("hamur-state")
export interface NavigationSource {
  get(): NavigationState
  subscribe(listener: () => void): () => void
}

export interface Submitted {
  /** The `{ id, instance?, value | failure | error }` of a no-JS post to a page. */
  handlerState?: unknown
}

export const SubmittedKey: InjectionKey<ShallowRef<Submitted>> = Symbol("hamur-submitted")
export const FormStatusKey: InjectionKey<FormStatusStore | null> = Symbol("hamur-form-status")
export const AppKey: InjectionKey<AppContext> = Symbol("hamur-app")
/** The `href` of the `Link` whose slot renders, read by `useLinkStatus()`. */
export const LinkHrefKey: InjectionKey<ComputedRef<string>> = Symbol("hamur-link-href")
export const NavigationKey: InjectionKey<ShallowRef<NavigationState>> = Symbol("hamur-navigation")
export const OutletValueKey: InjectionKey<() => unknown> = Symbol("hamur-outlet-value")
export const OutletKey: InjectionKey<ShallowRef<Slot | undefined>> = Symbol("hamur-outlet")
export const SlotsKey: InjectionKey<() => Record<string, () => VNode | undefined> | null> = Symbol("hamur-slots")
export const SlotTreesKey: InjectionKey<() => RenderEntry["outlets"]> = Symbol("hamur-slot-trees")
export const LayoutKey: InjectionKey<ComputedRef<ReturnType<typeof layoutOf>>> = Symbol("hamur-layout")
export const MarkdownPageKey: InjectionKey<ComputedRef<RenderEntry["markdownPage"]>> = Symbol("hamur-markdown-page")

export const detachedHref: (to: string | RouteLocation) => string = islandHref(
  { baseURL: "/" },
  (name) => new DiagnosticError(HAMUR_E4104, { name: `Link to the route "${name}"` }),
)
