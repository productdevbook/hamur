import type { Payload, RenderTree, ResolvedRoute } from "../../adapter/types.ts"
import type { PayloadList } from "./payload-list.ts"
import type { HamurError } from "../error.ts"
import type { LoaderCacheEntry } from "../loader-cache.ts"
import type { EntryType } from "./history.ts"
import type { Attempt, HookChain, NavigationState, NavigatorOptions, PaintedPage } from "./types.ts"
import type { LazyRoute, SlotWait } from "../routes.ts"
import type { Swap } from "../transition.ts"
import type { UrlReads } from "../url-reads.ts"

/** What `createNavigator` and its parts read and write while the navigator lives: one object, handed to each part. */
export interface NavigatorState {
  routes: LazyRoute[]
  errorPage: NavigatorOptions["errorPage"]
  /** The `meta` of the error page module; it makes a navigation that fails load its target as a document when it says islands or no scripts. */
  errorPageMeta?: NavigatorOptions["errorPageMeta"]
  navigationState: NavigationState
  /** When `pending` last turned true; `undefined` while it is false. */
  pendingSince: number | undefined
  /** `pending` was read through `get()`; never reset, as a page that read it once may show it again. */
  pendingRead: boolean
  counter: number
  navigations: number
  committedId: number
  /** The payload files visible and render links asked for since the page on screen was shown. */
  visibleFiles: number
  /** The page or layout transition running, which a newer update aborts. */
  swapping: Swap | undefined
  /** The last tree `update` got is a pending tree. */
  pendingShown: boolean
  /** Undefined while the error page or a boundary is on screen. */
  paintedPage: PaintedPage | undefined
  controller: AbortController | undefined
  key: string
  index: number
  at: number
  /** The key of the entry the page on screen was committed at; `pushState` entries point to it. */
  screenKey: string
  entryType: EntryType
  restoring: number | undefined
  /** Resolves once the popstate of a `restoring` history.go landed (or another popstate came first). */
  restoreLanded: (() => void) | undefined
  /** A pop the blockers let go after it was undone, and the index it lands on. */
  replaying: { index: number; landed: () => void; released?: true } | undefined
  rendered: string
  /** The path and query the data on screen was loaded for: a shallow update moves `rendered` and leaves this. */
  loadedPage: string
  currentRoute: ResolvedRoute | undefined
  attempt: Attempt | undefined
  unloading: boolean
  hookChain: HookChain | undefined
  /** The chain the guards ask, switched when a page commits, before the route hooks wait for the scroll frame. */
  guardChain: HookChain | undefined
  shownPayload: Payload
  /** How many times the client data cache was dropped. */
  drops: number
  markCount: number
  /** The resumed page's hook chain until its modules loaded. */
  resumedChain: HookChain | undefined
  resumePending: boolean
  layoutRendered: boolean
  destroyed: boolean
  /** The error page or a route boundary is on screen: nothing of it is kept, refreshed or repainted. */
  errorPageRendered: boolean
  navigated: boolean
  updating: boolean
  renders: number
  // From the history commit to the end of the navigation the entry is not the page on screen, so scrolling is not saved under it.
  unpainted: boolean
  shownDuringUpdate: HamurError | undefined
  /** The navigation (its id) or revalidation whose `restore` made the store hydrate; only it ends that hydration. */
  hydratingFor: number | object | undefined
  /** The intercepting route on screen in slot `slot` of the page `owner` of the page kept, with its data; any other commit clears it. */
  interception:
    | { owner: string; slot: string; tree: RenderTree; data: Record<string, unknown>; reads?: Record<string, unknown> }
    | undefined
  /** The slots of the page the entry painted, so the first navigation keeps a slot as later ones do. */
  seedingSlots: Promise<void> | undefined
  /** The pending component of each slot on screen whose data is on its way. */
  slotWaits: Map<string, SlotWait>
  /** Ends the slot loads the page on screen still waits for, once another page takes its place. */
  slotLoading: AbortController | undefined
  listed: PayloadList | undefined
  /** The dependencies of each route on screen, and the routes `refresh(key)` marked (with the mark's number) since their data loaded. */
  shownDeps: Record<string, string[]>
  shownEntries: Map<string, LoaderCacheEntry>
  /** The chain on screen and, for each of its routes with data, what that data was loaded for. */
  shownChain: LazyRoute[]
  shownLoads: Record<string, string>
  /** What the run that loaded each route on screen read from the URL, when it was recorded. */
  shownReads: Record<string, UrlReads>
  /** The routes on screen whose data is the build's, from a payload file or the prerendered document, so no other page keeps it. */
  fileRoutes: Set<string>
  /**
   * The routes on screen whose data a `refresh()` made stale, with the number reserved when it was asked; a
   * navigation never keeps them, and a commit that started after that number clears them.
   */
  dirty: Map<string, number>
}

export function createNavigatorState(
  initial: Pick<
    NavigatorState,
    | "routes"
    | "errorPage"
    | "errorPageMeta"
    | "shownPayload"
    | "errorPageRendered"
    | "resumePending"
    | "layoutRendered"
    | "drops"
  >,
): NavigatorState {
  return {
    ...initial,
    navigationState: { state: "idle", pending: false },
    pendingSince: undefined,
    pendingRead: false,
    counter: 0,
    navigations: 0,
    committedId: 0,
    visibleFiles: 0,
    swapping: undefined,
    pendingShown: false,
    paintedPage: undefined,
    controller: undefined,
    key: "",
    index: 0,
    at: 0,
    screenKey: "",
    entryType: "initial",
    restoring: undefined,
    restoreLanded: undefined,
    replaying: undefined,
    rendered: "",
    loadedPage: "",
    currentRoute: undefined,
    attempt: undefined,
    unloading: false,
    hookChain: undefined,
    guardChain: undefined,
    markCount: 0,
    resumedChain: undefined,
    destroyed: false,
    navigated: false,
    updating: false,
    renders: 0,
    unpainted: false,
    shownDuringUpdate: undefined,
    hydratingFor: undefined,
    interception: undefined,
    seedingSlots: undefined,
    slotWaits: new Map(),
    slotLoading: undefined,
    listed: undefined,
    shownDeps: {},
    shownEntries: new Map(),
    shownChain: [],
    shownLoads: {},
    shownReads: {},
    fileRoutes: new Set(),
    dirty: new Map(),
  }
}

/** The payload on screen without the reads of the intercepting page, which the page that paints it puts in; the payload an adapter holds stays as it is. */
export function pagePayload({ shownPayload, interception }: NavigatorState): Payload {
  const over = interception?.reads
  if (!over || !shownPayload.reads) return shownPayload
  const own = Object.entries(shownPayload.reads as Record<string, unknown>).filter(
    ([level]) => !Object.hasOwn(over, level),
  )
  return { ...shownPayload, reads: Object.fromEntries(own) }
}
