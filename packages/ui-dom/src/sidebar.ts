import {
  REASONS,
  SIDEBAR_CLOSE_MISSING_WARNING,
  SIDEBAR_DEFAULTS,
  SIDEBAR_FOCUS_LOST_WARNING,
  clampSidebarWidth,
  createChangeEventDetails,
  getSidebarDragWidth,
  getSidebarLabels,
  getSidebarNavIndex,
  getSidebarResizeKeyAction,
  getSidebarSeparatorValues,
  getSidebarVisualState,
  getSidebarWidthBounds,
  getSidebarWidthStyle,
  getSidebarCookie,
  isSidebarOnLeft,
  parseSidebarStorage,
  pickSidebarFocusTarget,
  serializeSidebarStorage,
} from '@hamur/ui-core'
import type {
  ChangeEventDetails,
  SidebarCollapsedTo,
  SidebarDrawerOpenChangeEventDetails,
  SidebarLabels,
  SidebarLength,
  SidebarMetrics,
  SidebarSectionChangeEventDetails,
  SidebarSide,
  SidebarStorage,
  SidebarWidthBounds,
  SidebarWidthChangeEventDetails,
} from '@hamur/ui-core'
import {
  createInstance,
  defineOptions,
  definePrimitive,
  linked,
  opt,
  pressable,
  ref,
} from '@hamur/ui-core/primitive/index'
import type {
  AnyInstance,
  ChangeInit,
  Context,
  Linked,
  PartContext,
  PartTree,
  Primitive,
  ResolvedOptions,
} from '@hamur/ui-core/primitive/index'
import { ownerDocument, ownerWindow } from '@hamur/ui-utils/owner'
import { activeElement, closest, contains } from '@hamur/ui-utils/shadowDom'
import { warn } from '@hamur/ui-utils/warn'
import { collapsibleApi, collapsiblePanelState, panelRenderOf, panelSizeOf } from './collapsible'
import type { CollapsibleApi, CollapsibleKind, CollapsibleRenderer } from './collapsible'
import { dialogPrimitive } from './dialog'
import type { DialogRuntime } from './dialog'
import { registerHotkey } from './hotkeys'
import { createMediaQuerySource } from './media-query'
import { SwipeDismissController } from './swipe-dismiss'
import type { SwipeDismissInput, SwipeDismissNativeEvent } from './swipe-dismiss'

const on = (flag: unknown) => (flag ? '' : undefined)
type Props = Record<string, any>
type Change = (key: string, value: unknown, init: ChangeInit<string, unknown>) => boolean
const changeOf = (context: Context<any, any>) => context.change as unknown as Change
type FocusTarget = HTMLElement | null | { current: HTMLElement | null } | (() => unknown) | boolean

/** What `actionsRef` holds while the Root is mounted. */
export interface SidebarActions {
  toggle(): void
  open(): void
  close(): void
  setWidth(width: number): void
  resetWidth(): void
}

/** What the renderer gives the Root. */
export interface SidebarRenderer {
  flushSync?: ((fn: () => void) => void) | undefined
}

const sidebarOptions = /* @__PURE__ */ defineOptions({
  open: /* @__PURE__ */ opt.boolean({
    controlled: true,
    default: SIDEBAR_DEFAULTS.open,
    reasons: [
      REASONS.triggerPress,
      REASONS.closePress,
      REASONS.keyboard,
      REASONS.drag,
      REASONS.imperativeAction,
    ],
    doc: 'Whether the sidebar is expanded on wide screens. Closed, it shows as `collapsedTo`.',
  }),
  collapsedTo: /* @__PURE__ */ opt.enum(['rail', 'hidden'], {
    default: SIDEBAR_DEFAULTS.collapsedTo,
    doc: 'What a closed sidebar shows on wide screens: a rail of icons, or nothing.',
  }),
  drawerOpen: /* @__PURE__ */ opt.boolean({
    doc: 'Whether the drawer is open on narrow screens. It starts closed and closes when the drawer query stops matching.',
  }),
  onDrawerOpenChange: /* @__PURE__ */ opt.callback<
    (open: boolean, details: SidebarDrawerOpenChangeEventDetails) => void
  >({ doc: 'Event handler called when the drawer is opened or closed.' }),
  drawerQuery: /* @__PURE__ */ opt.value<string | null>({
    doc: 'The media query under which the sidebar is a modal drawer, `(max-width: 767px)` by default; `null` never uses the drawer.',
  }),
  side: /* @__PURE__ */ opt.enum(['start', 'end'], {
    default: SIDEBAR_DEFAULTS.side,
    doc: 'The edge of the layout the sidebar is on: the left in left-to-right, the right in right-to-left for `start`.',
  }),
  width: /* @__PURE__ */ opt.number({
    controlled: true,
    default: SIDEBAR_DEFAULTS.width,
    reasons: [REASONS.drag, REASONS.keyboard, REASONS.imperativeAction],
    doc: 'The expanded width in pixels, set as `--sidebar-width` on the Root.',
  }),
  onWidthCommitted: /* @__PURE__ */ opt.callback<
    (width: number, details: SidebarWidthChangeEventDetails) => void
  >({ doc: 'Event handler called once a resize ends: a drag released, a key pressed.' }),
  minWidth: /* @__PURE__ */ opt.value<SidebarLength>({
    default: SIDEBAR_DEFAULTS.minWidth,
    doc: 'The smallest width: pixels, or a CSS length in `px`, `rem`, `em`, `vw`, `vh` or `%` of the viewport.',
  }),
  maxWidth: /* @__PURE__ */ opt.value<SidebarLength>({
    default: SIDEBAR_DEFAULTS.maxWidth,
    doc: "The largest width, as `minWidth`; also capped by the viewport's width.",
  }),
  collapseThreshold: /* @__PURE__ */ opt.value<number | null>({
    doc: 'Dragging narrower than this many pixels collapses the sidebar; without one the drag stops at `minWidth`.',
  }),
  step: /* @__PURE__ */ opt.number({
    default: SIDEBAR_DEFAULTS.step,
    doc: 'The pixels an arrow key moves the resize handle.',
  }),
  largeStep: /* @__PURE__ */ opt.number({
    default: SIDEBAR_DEFAULTS.largeStep,
    doc: 'The pixels Shift with an arrow key, Page Up or Page Down move the resize handle.',
  }),
  shortcut: /* @__PURE__ */ opt.value<string | null>({
    doc: 'The keyboard shortcut that toggles the sidebar, `Mod+B` by default (`Mod` is Command on Apple platforms, Control elsewhere); `null` turns it off.',
  }),
  storageKey: /* @__PURE__ */ opt.string({
    doc: 'Keeps `open`, `collapsedTo` and the width across reloads under this key while they are uncontrolled; off when absent.',
  }),
  storage: /* @__PURE__ */ opt.enum(['cookie', 'local'], {
    default: SIDEBAR_DEFAULTS.storage,
    doc: 'Where `storageKey` keeps the state: a cookie a server can read, or `localStorage`, applied before the first paint.',
  }),
  closeOnNavigate: /* @__PURE__ */ opt.boolean({
    default: SIDEBAR_DEFAULTS.closeOnNavigate,
    doc: 'Whether a press on a link in the drawer closes it.',
  }),
  navigationKeys: /* @__PURE__ */ opt.boolean({
    default: SIDEBAR_DEFAULTS.navigationKeys,
    doc: 'Whether Up, Down, Home and End move between the items of a Nav.',
  }),
  initialFocus: /* @__PURE__ */ opt.value<FocusTarget>({
    doc: 'The element the drawer focuses when it opens; the Panel by default.',
  }),
  finalFocus: /* @__PURE__ */ opt.value<FocusTarget>({
    doc: 'The element focused when the drawer closes, or when the panel is hidden with focus inside; the Trigger by default.',
  }),
  actionsRef: /* @__PURE__ */ opt.value<{ current: SidebarActions | null } | undefined>({
    doc: 'A ref to imperative actions: `toggle`, `open`, `close`, `setWidth` and `resetWidth`.',
  }),
  labels: /* @__PURE__ */ opt.value<Partial<SidebarLabels>>({
    doc: 'The texts of the sidebar: `sidebar` ("Sidebar"), `trigger` ("Sidebar"), `close` ("Close sidebar"), `width` ("{value} pixels") and `collapsed` ("Collapsed").',
  }),
  handle: /* @__PURE__ */ opt.value<SidebarHandle | undefined>({
    doc: 'A handle from `Sidebar.createHandle()`, to toggle the sidebar from outside the Root.',
  }),
  renderer: /* @__PURE__ */ opt.value<SidebarRenderer | undefined>({ internal: true }),
})

type Options = ResolvedOptions<typeof sidebarOptions>

type DialogInstance = AnyInstance & { readonly api: DialogRuntime }

/** With `open` or `width` controlled, the values are the app's: nothing is stored or read. */
const isControlled = (options: { open?: boolean | undefined; width?: number | undefined }) =>
  options.open !== undefined || options.width !== undefined

const sidebarState = (options: {
  storageKey?: string | undefined
  storage?: SidebarStorage
  open?: boolean | undefined
  width?: number | undefined
}) => ({
  /** Where the client stage reads the stored state: the options it was made with. */
  persist: {
    key: isControlled(options) ? undefined : options.storageKey,
    storage: options.storage ?? SIDEBAR_DEFAULTS.storage,
  },
  /** The stored `collapsedTo`, in force until the `collapsedTo` option changes. */
  storedCollapsedTo: null as SidebarCollapsedTo | null,
  /** Whether the drawer query matches: the client's. */
  drawer: false,
  drawerOpenState: false,
  layer: linked<typeof dialogPrimitive>(),
  resizing: false,
  railWidth: 0,
  metrics: null as SidebarMetrics | null,
  /** The active MenuButtons, for `data-current-within` and the scroll into view. */
  current: [] as readonly Element[],
})

/** The state the Sidebar's parts read. */
export interface SidebarView {
  readonly persist: { readonly key: string | undefined; readonly storage: SidebarStorage }
  readonly storedCollapsedTo: SidebarCollapsedTo | null
  readonly open: boolean
  readonly width: number
  readonly drawer: boolean
  readonly drawerOpenState: boolean
  readonly layer: Linked<typeof dialogPrimitive> | undefined
  readonly resizing: boolean
  readonly railWidth: number
  readonly metrics: SidebarMetrics | null
  readonly current: readonly Element[]
}

const labelsCache = new WeakMap<object, SidebarLabels>()
const DEFAULT_LABELS = /* @__PURE__ */ getSidebarLabels(undefined)
/** The labels of the options, one object per `labels` value. */
export function getSidebarOptionLabels(options: { labels?: Partial<SidebarLabels> | undefined }) {
  const { labels } = options
  if (!labels) return DEFAULT_LABELS
  let resolved = labelsCache.get(labels)
  if (!resolved) labelsCache.set(labels, (resolved = getSidebarLabels(labels)))
  return resolved
}

const collapsedToOf = (state: SidebarView, options: Options) =>
  state.storedCollapsedTo ?? options.collapsedTo
const drawerOpenOf = (state: SidebarView, options: Options) =>
  state.drawer && (options.drawerOpen ?? state.drawerOpenState)
const visualOf = (state: SidebarView, options: Options) =>
  getSidebarVisualState({
    open: state.open,
    collapsedTo: collapsedToOf(state, options),
    drawer: state.drawer,
    drawerOpen: drawerOpenOf(state, options),
  })
const boundsOf = (state: SidebarView, options: Options) =>
  getSidebarWidthBounds({
    minWidth: options.minWidth,
    maxWidth: options.maxWidth,
    metrics: state.metrics,
  })
const widthOf = (state: SidebarView, options: Options) =>
  clampSidebarWidth(state.width, boundsOf(state, options))
const layerMounted = (state: SidebarView) => Boolean(state.layer?.state.mounted)
const layerStatus = (state: SidebarView) =>
  state.layer?.state.transitionStatus as 'starting' | 'ending' | undefined
const panelHidden = (state: SidebarView, options: Options) =>
  state.drawer ? !drawerOpenOf(state, options) && !layerMounted(state) : false

const modeAttrs = {
  'data-open': (state: SidebarView, options: Options) => on(visualOf(state, options).open),
  'data-closed': (state: SidebarView, options: Options) => on(!visualOf(state, options).open),
  'data-collapsed': (state: SidebarView, options: Options) => visualOf(state, options).collapsed,
  'data-drawer': (state: SidebarView) => on(state.drawer),
  'data-side': (_: SidebarView, options: Options) => options.side,
}

const modeState = (state: SidebarView, options: Options) => {
  const visual = visualOf(state, options)
  return {
    open: visual.open,
    collapsed: visual.collapsed ?? null,
    drawer: state.drawer,
    side: options.side,
    resizing: state.resizing,
  }
}

const buttonProps = {
  nativeButton: /* @__PURE__ */ opt.boolean({
    default: true,
    doc: 'Whether the component renders a native `<button>` element when replacing it via the `render` prop.',
  }),
}
const buttonAttrs = {
  type: (_: unknown, __: unknown, props: { nativeButton: boolean }) =>
    props.nativeButton ? 'button' : undefined,
  role: (_: unknown, __: unknown, props: { nativeButton: boolean }) =>
    props.nativeButton ? undefined : 'button',
  tabindex: (_: unknown, __: unknown, props: { nativeButton: boolean }) =>
    props.nativeButton ? undefined : '0',
}

/** The selectors the Nav's keys move between. */
const NAV_ITEMS =
  '[data-slot="sidebar-menu-item-button"],[data-slot="sidebar-menu-item-submenu-trigger"],[data-slot="sidebar-group-trigger"]'

export interface SidebarApi {
  readonly actions: SidebarActions
  toggle(event?: Event, trigger?: Element): void
  setOpen(open: boolean, details: ChangeEventDetails<any>): void
  setDrawerOpen(open: boolean, details: ChangeEventDetails<any>): void
  close(event?: Event, trigger?: Element): void
  /** A MenuButton link's press: closes the drawer with `closeOnNavigate`. */
  navigate(event: Event, element: Element): void
  attachRoot(element: HTMLElement): () => void
  attachTrigger(element: HTMLElement): () => void
  attachPanel(element: HTMLElement, part: PartContext): () => void
  attachClose(): () => void
  attachHandle(element: HTMLElement): () => void
  attachSwipeArea(element: HTMLElement): () => void
  attachContent(element: HTMLElement): () => void
  attachMenu(element: HTMLElement): () => void
  /** An active MenuButton's element while it is active; returns the release. */
  registerCurrent(element: Element): () => void
  panelEvent(type: string, event: Event): void
  handleKey(event: KeyboardEvent): void
  startDrag(event: PointerEvent, element: HTMLElement): void
  swipeAreaEvent(type: string, event: Event, element: Element): void
  navKey(event: KeyboardEvent, nav: Element): void
  /** Whether the inline sidebar is the rail. */
  readonly rail: boolean
  /** The Root's element while mounted. */
  readonly root: HTMLElement | null
}

const readMetrics = (element: Element): SidebarMetrics => {
  const win = ownerWindow(element)
  const doc = ownerDocument(element)
  return {
    rootFontSize: parseFloat(win.getComputedStyle(doc.documentElement).fontSize) || 16,
    fontSize: parseFloat(win.getComputedStyle(element).fontSize) || 16,
    viewportWidth: win.innerWidth,
    viewportHeight: win.innerHeight,
  }
}
const isRtl = (element: Element) =>
  ownerWindow(element).getComputedStyle(element).direction === 'rtl'
const isLink = (element: Element) => element.tagName === 'A' && element.hasAttribute('href')
const focusOf = (target: unknown): HTMLElement | null => {
  const value = typeof target === 'function' ? (target as () => unknown)() : target
  if (value && typeof value === 'object' && 'current' in value) {
    return (value as { current: HTMLElement | null }).current
  }
  return value instanceof Object && 'focus' in value ? (value as HTMLElement) : null
}

function readStorage(doc: Document, key: string, storage: SidebarStorage) {
  try {
    if (storage === 'local') return parseSidebarStorage(doc.defaultView?.localStorage.getItem(key))
    const entry = doc.cookie.split('; ').find((each) => each.startsWith(`${key}=`))
    return entry ? parseSidebarStorage(decodeURIComponent(entry.slice(key.length + 1))) : null
  } catch {
    return null
  }
}

const SWIPE_OPEN_DISTANCE = 40

function createSidebarApi(context: Context<any, any>): SidebarApi {
  const { instance } = context
  const state = context.state as unknown as SidebarView
  const options = context.options as unknown as Options
  const set = context.set as (key: string, value: unknown) => void
  let root: HTMLElement | null = null
  let panel: HTMLElement | null = null
  let closes = 0
  let lastTrigger: Element | null = null
  const triggers: HTMLElement[] = []
  const current = new Set<Element>()
  let layer: DialogInstance | null = null

  const drawerOpen = () => drawerOpenOf(state, options)
  const flushSync = (fn: () => void) => {
    const flush = options.renderer?.flushSync
    if (flush) flush(fn)
    else fn()
  }

  let collapsedTo: SidebarCollapsedTo | undefined
  const store = () => {
    const key = options.storageKey
    if (!key || !root || isControlled(options)) return
    const value = {
      open: state.open,
      collapsedTo: collapsedToOf(state, options),
      width: state.width,
    }
    try {
      if (options.storage === 'local') {
        ownerWindow(root).localStorage.setItem(key, serializeSidebarStorage(value))
      } else ownerDocument(root).cookie = getSidebarCookie(key, value)
    } catch {}
  }

  const finalTarget = (cause?: Element) =>
    pickSidebarFocusTarget<HTMLElement>(
      cause && (cause as HTMLElement).isConnected && !contains(panel, cause)
        ? (cause as HTMLElement)
        : null,
      triggers.find((each) => each.isConnected && !contains(panel, each)),
      focusOf(options.finalFocus),
    )

  // Rules 2 and 3 of 5.6: focus leaves what the next state hides, before it is hidden.
  const moveFocusBefore = (nextOpen: boolean, cause?: Element) => {
    if (!panel || state.drawer || nextOpen) return
    const focused = activeElement(ownerDocument(panel)) as HTMLElement | null
    if (!focused || !contains(panel, focused)) return
    if (collapsedToOf(state, options) === 'rail') {
      const hidden =
        closest(focused, '[data-slot="sidebar-menu-item-action"]') ||
        closest(focused, '[data-slot="sidebar-group-trigger"]') ||
        closest(focused, '[data-slot="sidebar-group-action"]') ||
        closest(focused, '[data-slot="sidebar-menu-item-submenu"]')
      if (!hidden) return
      const item = closest(hidden, '[data-slot="sidebar-menu-item"]')
      const own = Array.from(
        item?.querySelectorAll<HTMLElement>(
          '[data-slot="sidebar-menu-item-button"],[data-slot="sidebar-menu-item-submenu-trigger"]',
        ) ?? [],
      ).find((each) => closest(each.parentElement, '[data-slot="sidebar-menu-item"]') === item)
      const target = own ?? finalTarget(cause)
      target?.focus({ preventScroll: true })
      return
    }
    const target = finalTarget(cause)
    if (target) target.focus({ preventScroll: true })
    else if (process.env.NODE_ENV !== 'production') warn(SIDEBAR_FOCUS_LOST_WARNING)
  }

  const setOpen = (next: boolean, details: ChangeEventDetails<any>) => {
    if (next === state.open) return
    moveFocusBefore(next, details.trigger)
    flushSync(() => {
      const written = changeOf(context)('open', next, {
        reason: details.reason,
        event: details.event,
        trigger: details.trigger,
      })
      if (written) {
        store()
      }
    })
  }

  const setDrawerOpen = (next: boolean, details: ChangeEventDetails<any>) => {
    if (next === drawerOpen()) return
    options.onDrawerOpenChange?.(next, details as SidebarDrawerOpenChangeEventDetails)
    if ((details as { isCanceled?: boolean }).isCanceled) return
    if (next && details.trigger) lastTrigger = details.trigger
    if (options.drawerOpen === undefined) set('drawerOpenState', next)
    if (next && closes === 0 && process.env.NODE_ENV !== 'production') {
      queueMicrotask(() => {
        if (closes === 0 && drawerOpen()) warn(SIDEBAR_CLOSE_MISSING_WARNING)
      })
    }
  }

  const toggle = (event?: Event, trigger?: Element, reason: string = REASONS.triggerPress) => {
    if (state.drawer) setDrawerOpen(!drawerOpen(), createChangeEventDetails(reason, event, trigger))
    else setOpen(!state.open, createChangeEventDetails(reason, event, trigger))
  }

  const setWidth = (width: number, details: ChangeEventDetails<any>, commit: boolean) => {
    const next = clampSidebarWidth(width, boundsOf(state, options))
    if (next !== state.width) {
      changeOf(context)('width', next, {
        reason: details.reason,
        event: details.event,
        trigger: details.trigger,
      })
    }
    if (commit) {
      options.onWidthCommitted?.(state.width, details as SidebarWidthChangeEventDetails)
      store()
    }
  }

  // Its own graph, not the root's scope: a renderer that ends and starts the root's effects again
  // (React's StrictMode) would otherwise leave the panel bound to a destroyed layer.
  const createLayer = () => {
    if (context.host.env !== 'browser') return null
    const made = createInstance(dialogPrimitive, {
      host: context.host,
      options: layerOptions(),
    }) as unknown as DialogInstance
    layer = made
    set('layer', made)
    return made
  }
  const layerOptions = () => ({
    open: drawerOpen(),
    modal: true,
    onOpenChange: (next: boolean, given: ChangeEventDetails<any>) => setDrawerOpen(next, given),
    renderer: { flushSync },
  })

  const actions: SidebarActions = {
    toggle: () => toggle(undefined, undefined, REASONS.imperativeAction),
    open: () =>
      state.drawer
        ? setDrawerOpen(true, createChangeEventDetails(REASONS.imperativeAction))
        : setOpen(true, createChangeEventDetails(REASONS.imperativeAction)),
    close: () =>
      state.drawer
        ? setDrawerOpen(false, createChangeEventDetails(REASONS.imperativeAction))
        : setOpen(false, createChangeEventDetails(REASONS.imperativeAction)),
    setWidth: (width) => setWidth(width, createChangeEventDetails(REASONS.imperativeAction), true),
    resetWidth: () =>
      setWidth(
        (options as { defaultWidth?: number }).defaultWidth ?? SIDEBAR_DEFAULTS.width,
        createChangeEventDetails(REASONS.imperativeAction),
        true,
      ),
  }

  const syncHotkey = () => {
    const shortcut = options.shortcut === undefined ? SIDEBAR_DEFAULTS.shortcut : options.shortcut
    if (!shortcut || !root) return undefined
    const control = triggers.find((each) => each.isConnected) ?? triggers[0]
    return registerHotkey(shortcut, (event) => toggle(event, undefined, REASONS.keyboard), {
      target: ownerDocument(root),
      control,
      editable: false,
    })
  }

  const api: SidebarApi = {
    actions,
    toggle: (event, trigger) => toggle(event, trigger),
    setOpen,
    setDrawerOpen,
    close(event, trigger) {
      if (state.drawer)
        setDrawerOpen(false, createChangeEventDetails(REASONS.closePress, event, trigger))
      else setOpen(false, createChangeEventDetails(REASONS.closePress, event, trigger))
    },
    navigate(event, element) {
      if (!state.drawer || !options.closeOnNavigate || !isLink(element) || !drawerOpen()) return
      setDrawerOpen(false, createChangeEventDetails(REASONS.linkPress, event, element))
    },
    attachRoot(element) {
      root = element
      const cleanups: (() => void)[] = []
      const win = ownerWindow(element)
      const measure = () => set('metrics', readMetrics(element))
      measure()
      win.addEventListener('resize', measure)
      cleanups.push(() => win.removeEventListener('resize', measure))
      const restore = (event: PageTransitionEvent) => {
        if (!event.persisted || !options.storageKey || isControlled(options)) return
        const saved = readStorage(ownerDocument(element), options.storageKey, options.storage)
        if (!saved) return
        instance.batch(() => {
          if (saved.collapsedTo !== undefined) set('storedCollapsedTo', saved.collapsedTo)
          if (saved.width !== undefined) set('width', saved.width)
          moveFocusBefore(saved.open ?? state.open)
          if (saved.open !== undefined) set('open', saved.open)
        })
      }
      win.addEventListener('pageshow', restore)
      cleanups.push(() => win.removeEventListener('pageshow', restore))
      let query: string | null | undefined
      let stopQuery: (() => void) | undefined
      let hotkey: (() => void) | undefined
      let shortcut: string | null | undefined | false = false
      restartHotkey = () => {
        hotkey?.()
        hotkey = syncHotkey()
      }
      cleanups.push(
        instance.watch((tracker) => {
          const view = instance.view(tracker).options as unknown as Options
          const nextQuery =
            view.drawerQuery === undefined ? SIDEBAR_DEFAULTS.drawerQuery : view.drawerQuery
          if (nextQuery !== query) {
            query = nextQuery
            stopQuery?.()
            stopQuery = undefined
            if (query) {
              const source = createMediaQuerySource(query, {
                matchMedia: win.matchMedia?.bind(win),
              })
              const sync = () => {
                const matches = source.getSnapshot()
                if (matches === state.drawer) return
                if (!matches && drawerOpen()) {
                  setDrawerOpen(false, createChangeEventDetails(REASONS.windowResize))
                }
                if (matches) moveFocusBefore(false)
                set('drawer', matches)
              }
              sync()
              stopQuery = source.subscribe(sync)
            } else if (state.drawer) {
              set('drawer', false)
            }
          }
          if (view.shortcut !== shortcut) {
            shortcut = view.shortcut
            restartHotkey?.()
          }
          // A `collapsedTo` the app changes at run time replaces the stored one and is stored.
          if (view.collapsedTo !== collapsedTo) {
            const changed = collapsedTo !== undefined
            collapsedTo = view.collapsedTo
            if (changed) {
              set('storedCollapsedTo', null)
              store()
            }
          }
        }),
      )
      cleanups.push(
        instance.watch((tracker) => {
          const view = instance.view(tracker)
          const next = layerOptions()
          void (view.state as unknown as SidebarView).drawerOpenState
          void (view.options as unknown as Options).drawerOpen
          void (view.state as unknown as SidebarView).drawer
          if (layer) layer.update(next as never)
        }),
      )
      const actionsRef = options.actionsRef
      if (actionsRef) actionsRef.current = actions
      const detachHandle = options.handle?.attach(instance, actions)
      return () => {
        for (const cleanup of cleanups.splice(0)) cleanup()
        stopQuery?.()
        hotkey?.()
        detachHandle?.()
        if (actionsRef && actionsRef.current === actions) actionsRef.current = null
        if (root === element) root = null
        restartHotkey = undefined
      }
    },
    attachTrigger(element) {
      triggers.push(element)
      restartHotkey?.()
      return () => {
        triggers.splice(triggers.indexOf(element), 1)
        restartHotkey?.()
        if (lastTrigger === element) lastTrigger = null
      }
    },
    attachPanel(element, part) {
      panel = element
      let release: (() => void) | undefined
      const popupPart = {
        get props() {
          return {
            initialFocus: options.initialFocus ?? (() => element),
            finalFocus: options.finalFocus ?? (() => finalTarget(lastTrigger ?? undefined) ?? true),
          }
        },
        watchProps: part.watchProps,
      }
      const stop = instance.watch((tracker) => {
        const drawer = (instance.view(tracker).state as unknown as SidebarView).drawer
        if (drawer && !release) {
          const made = createLayer()
          if (!made) return
          const unbind = made.api.bindPopup(element, popupPart as never)
          made.commit()
          const swipe = bindPanelSwipe(element)
          release = () => {
            swipe()
            unbind()
            made.destroy()
            if (layer === made) {
              layer = null
              set('layer', undefined)
            }
          }
        } else if (!drawer && release) {
          release()
          release = undefined
        }
      })
      const measureRail = () => {
        if (visualOf(state, options).rail) set('railWidth', element.getBoundingClientRect().width)
      }
      const observer =
        typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measureRail)
      observer?.observe(element)
      measureRail()
      return () => {
        stop()
        observer?.disconnect()
        release?.()
        release = undefined
        if (panel === element) panel = null
      }
    },
    attachClose() {
      closes += 1
      return () => {
        closes -= 1
      }
    },
    attachHandle(element) {
      let pointer: { id: number; x: number; width: number; moved: boolean } | null = null
      const win = ownerWindow(element)
      const move = (event: PointerEvent) => {
        if (!pointer || event.pointerId !== pointer.id) return
        const bounds = boundsOf(state, options)
        const { width, collapse } = getSidebarDragWidth({
          startWidth: pointer.width,
          deltaX: event.clientX - pointer.x,
          side: options.side,
          rtl: isRtl(element),
          bounds,
          collapseThreshold: options.collapseThreshold ?? null,
        })
        pointer.moved = true
        const given = createChangeEventDetails(REASONS.drag, event, element)
        if (collapse) {
          if (state.open) setOpen(false, given)
          return
        }
        if (!state.open) setOpen(true, given)
        setWidth(width, given, false)
      }
      const end = (event: PointerEvent) => {
        if (!pointer || event.pointerId !== pointer.id) return
        const moved = pointer.moved
        pointer = null
        set('resizing', false)
        win.removeEventListener('pointermove', move)
        win.removeEventListener('pointerup', end)
        win.removeEventListener('pointercancel', end)
        if (moved) {
          options.onWidthCommitted?.(
            state.width,
            createChangeEventDetails(REASONS.drag, event, element) as never,
          )
          store()
        }
      }
      dragStart = (event, el) => {
        if (el !== element || event.button !== 0 || state.drawer) return
        event.preventDefault()
        pointer = {
          id: event.pointerId,
          x: event.clientX,
          width: state.open ? state.width : boundsOf(state, options).min,
          moved: false,
        }
        set('resizing', true)
        win.addEventListener('pointermove', move)
        win.addEventListener('pointerup', end)
        win.addEventListener('pointercancel', end)
      }
      const dblclick = (event: MouseEvent) =>
        setOpen(!state.open, createChangeEventDetails(REASONS.drag, event, element))
      element.addEventListener('dblclick', dblclick)
      return () => {
        element.removeEventListener('dblclick', dblclick)
        win.removeEventListener('pointermove', move)
        win.removeEventListener('pointerup', end)
        win.removeEventListener('pointercancel', end)
        if (pointer) set('resizing', false)
        pointer = null
      }
    },
    attachSwipeArea(element) {
      let opened = false
      const swipe = new SwipeDismissController(() => ({
        enabled: state.drawer && !drawerOpen(),
        directions: [isSidebarOnLeft(options.side, isRtl(element)) ? 'right' : 'left'],
        getElement: () => element,
        trackDrag: false,
        movementCssVars: { x: '--sidebar-swipe-x', y: '--sidebar-swipe-y' },
        onSwipeStart() {
          opened = false
        },
        onRelease({ event, direction, deltaX }) {
          const wanted = isSidebarOnLeft(options.side, isRtl(element)) ? 'right' : 'left'
          if (!opened && direction === wanted && Math.abs(deltaX) >= SWIPE_OPEN_DISTANCE) {
            opened = true
            setDrawerOpen(true, createChangeEventDetails(REASONS.swipe, event as Event, element))
          }
          return false
        },
      }))
      areas.set(element, swipe)
      return () => {
        areas.delete(element)
        swipe.dispose()
      }
    },
    attachContent(element) {
      const active = Array.from(current).find((each) => contains(element, each)) as
        | HTMLElement
        | undefined
      if (active) {
        const box = element.getBoundingClientRect()
        const item = active.getBoundingClientRect()
        if (item.top < box.top || item.bottom > box.bottom) {
          element.scrollTop += item.top - box.top - (box.height - item.height) / 2
        }
      }
      return () => {}
    },
    attachMenu(element) {
      let live = true
      const write = () => {
        if (!live) return
        let level = 1
        let node = element.parentElement
        while (node && node !== root) {
          if (node.getAttribute('data-slot') === 'sidebar-menu') level += 1
          node = node.parentElement
        }
        element.setAttribute('data-level', String(level))
      }
      write()
      // A framework may bind a nested Menu before its ancestors are in place.
      queueMicrotask(write)
      return () => {
        live = false
      }
    },
    registerCurrent(element) {
      current.add(element)
      set('current', Array.from(current))
      return () => {
        current.delete(element)
        set('current', Array.from(current))
      }
    },
    panelEvent(type, event) {
      if (state.drawer && layer) layer.api.popupEvent(type, event)
      const swipe = panel && panelSwipe
      if (swipe && state.drawer && drawerOpen()) swipeEvent(swipe, type, event, panel!)
    },
    handleKey(event) {
      const element = event.currentTarget as HTMLElement | null
      const target = element ?? root
      const action = getSidebarResizeKeyAction({
        key: event.key,
        shiftKey: event.shiftKey,
        side: options.side,
        rtl: target ? isRtl(target) : false,
        open: state.open,
        width: state.width,
        bounds: boundsOf(state, options),
        step: options.step,
        largeStep: options.largeStep,
      })
      if (!action) return
      event.preventDefault()
      const given = createChangeEventDetails(REASONS.keyboard, event, element ?? undefined)
      if (action.type === 'toggle') setOpen(!state.open, given)
      else setWidth(action.width, given, true)
    },
    startDrag(event, element) {
      dragStart?.(event, element)
    },
    swipeAreaEvent(type, event, element) {
      const swipe = areas.get(element)
      if (swipe) swipeEvent(swipe, type, event, element)
    },
    navKey(event, nav) {
      if (!options.navigationKeys || event.altKey || event.ctrlKey || event.metaKey) return
      const items = Array.from(nav.querySelectorAll<HTMLElement>(NAV_ITEMS)).filter(
        (each) => !closest(each, '[inert],[hidden]') && (each.checkVisibility?.() ?? true),
      )
      const focused = activeElement(ownerDocument(nav))
      const index = items.indexOf(focused as HTMLElement)
      if (index < 0 && event.key !== 'Home' && event.key !== 'End') return
      const next = getSidebarNavIndex(event.key, index, items.length)
      if (next == null) {
        if (['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) event.preventDefault()
        return
      }
      event.preventDefault()
      items[next].focus()
    },
    get rail() {
      return visualOf(state, options).rail
    },
    get root() {
      return root
    },
  }

  let restartHotkey: (() => void) | undefined
  let dragStart: ((event: PointerEvent, element: HTMLElement) => void) | undefined
  const areas = new WeakMap<Element, SwipeDismissController>()
  let panelSwipe: SwipeDismissController | null = null

  function bindPanelSwipe(element: HTMLElement) {
    const swipe = new SwipeDismissController(() => ({
      enabled: state.drawer && drawerOpen(),
      directions: [isSidebarOnLeft(options.side, isRtl(element)) ? 'left' : 'right'],
      getElement: () => element,
      movementCssVars: { x: '--sidebar-swipe-x', y: '--sidebar-swipe-y' },
      onDismiss(event) {
        setDrawerOpen(false, createChangeEventDetails(REASONS.swipe, event as Event, element))
      },
    }))
    panelSwipe = swipe
    return () => {
      if (panelSwipe === swipe) panelSwipe = null
      swipe.dispose()
    }
  }

  return api
}

function swipeEvent(swipe: SwipeDismissController, type: string, event: Event, element: Element) {
  const pointer = type.startsWith('pointer')
  if (pointer && (event as PointerEvent).pointerType === 'touch') return
  const given: SwipeDismissInput = {
    event: event as SwipeDismissNativeEvent,
    currentTarget: element as HTMLElement,
    timeStamp: event.timeStamp,
  }
  if (type === 'pointerdown' || type === 'touchstart') swipe.handleStart(given)
  else if (type === 'pointermove' || type === 'touchmove') swipe.handleMove(given)
  else swipe.handleEnd(given)
}

const apis = new WeakMap<AnyInstance, SidebarApi>()

const SWIPE_TYPES = [
  'pointerdown',
  'pointermove',
  'pointerup',
  'pointercancel',
  'touchstart',
  'touchmove',
  'touchend',
  'touchcancel',
] as const
const panelOn: Record<string, (event: Event, part: PartContext) => void> = {}
for (const type of ['keydown', 'mousedown', ...SWIPE_TYPES]) {
  panelOn[type] = (event, part) => (part.api as SidebarApi).panelEvent(type, event)
}
const areaOn: Record<string, (event: Event, part: PartContext) => void> = {}
for (const type of SWIPE_TYPES) {
  areaOn[type] = (event, part) => (part.api as SidebarApi).swipeAreaEvent(type, event, part.el)
}

/**
 * Sidebar as a primitive (`log/sidebar-research.md`): the app's side panel, inline beside the
 * content on wide screens (expanded, a rail of icons, or hidden and `inert`) and the same Panel
 * element a modal drawer under `drawerQuery`, through the dialog layer Dialog and Drawer use.
 * The Root owns the state, the shortcut and the storage and sets `--sidebar-width`; the Trigger
 * and the Close toggle; the ResizeHandle is a Window Splitter separator over one panel in
 * pixels; the SwipeArea opens the drawer with a swipe. Groups and items are
 * `sidebarGroupPrimitive` and `sidebarMenuItemPrimitive`, linked to the Root.
 */
export const sidebarPrimitive = /* @__PURE__ */ definePrimitive({
  name: 'sidebar',
  options: sidebarOptions,
  state: sidebarState,
  // The stored state, before the first paint after hydration (5.7): the server knows only props.
  client: (state, host) => {
    const { key, storage } = (state as unknown as SidebarView).persist
    const doc = host.document ?? (typeof document === 'undefined' ? undefined : document)
    const stored = key && doc ? readStorage(doc, key, storage) : null
    return {
      ...(stored?.open !== undefined && { open: stored.open }),
      ...(stored?.width !== undefined && { width: stored.width }),
      ...(stored?.collapsedTo !== undefined && { storedCollapsedTo: stored.collapsedTo }),
    } as never
  },
  api: (context): SidebarApi => {
    let made = apis.get(context.instance)
    if (!made) apis.set(context.instance, (made = createSidebarApi(context)))
    return made
  },
  slots: (slot) => ({
    root: slot({
      attrs: {
        ...modeAttrs,
        'data-resizing': (state: SidebarView) => on(state.resizing),
        style: (state: SidebarView, options: Options) =>
          getSidebarWidthStyle(widthOf(state, options)),
      },
      bind: (el, part) => (part.api as SidebarApi).attachRoot(el as HTMLElement),
      state: modeState,
    }),
    trigger: slot({
      props: buttonProps,
      attrs: {
        ...buttonAttrs,
        'aria-label': (_: SidebarView, options: Options) => getSidebarOptionLabels(options).trigger,
        'aria-expanded': (state: SidebarView, options: Options) =>
          String(visualOf(state, options).open),
        'aria-controls': /* @__PURE__ */ ref('panel'),
        'aria-haspopup': (state: SidebarView) => (state.drawer ? 'dialog' : undefined),
        'data-panel-open': (state: SidebarView, options: Options) =>
          on(visualOf(state, options).open),
        'data-drawer': (state: SidebarView) => on(state.drawer),
      },
      press: (part, event) => (part.api as SidebarApi).toggle(event, part.el),
      bind: (el, part) => (part.api as SidebarApi).attachTrigger(el as HTMLElement),
      state: modeState,
    }),
    panel: slot({
      attrs: {
        ...modeAttrs,
        'data-resizing': (state: SidebarView) => on(state.resizing),
        role: (state: SidebarView) => (state.drawer ? 'dialog' : undefined),
        'aria-modal': (state: SidebarView) => (state.drawer ? 'true' : undefined),
        'aria-label': (state: SidebarView, options: Options) =>
          state.drawer ? getSidebarOptionLabels(options).sidebar : undefined,
        tabindex: (state: SidebarView) => (state.drawer ? '-1' : undefined),
        hidden: (state: SidebarView, options: Options) => on(panelHidden(state, options)),
        inert: (state: SidebarView, options: Options) =>
          on(!state.drawer && visualOf(state, options).hidden),
        'data-starting-style': (state: SidebarView) =>
          on(state.drawer && layerStatus(state) === 'starting'),
        'data-ending-style': (state: SidebarView) =>
          on(state.drawer && layerStatus(state) === 'ending'),
      },
      on: panelOn as never,
      bind: (el, part) => (part.api as SidebarApi).attachPanel(el as HTMLElement, part),
      state: modeState,
    }),
    close: slot({
      props: buttonProps,
      attrs: {
        ...buttonAttrs,
        'aria-label': (_: SidebarView, options: Options) => getSidebarOptionLabels(options).close,
      },
      press: (part, event) => (part.api as SidebarApi).close(event, part.el),
      bind: (_, part) => (part.api as SidebarApi).attachClose(),
      state: modeState,
    }),
    resizeHandle: slot({
      attrs: {
        role: 'separator',
        'aria-orientation': 'vertical',
        tabindex: (state: SidebarView, options: Options) =>
          state.drawer || visualOf(state, options).hidden ? undefined : '0',
        'aria-valuenow': (state: SidebarView, options: Options) =>
          String(separatorOf(state, options).now),
        'aria-valuemin': (state: SidebarView, options: Options) =>
          String(separatorOf(state, options).min),
        'aria-valuemax': (state: SidebarView, options: Options) =>
          String(separatorOf(state, options).max),
        'aria-valuetext': (state: SidebarView, options: Options) =>
          separatorOf(state, options).text,
        'aria-controls': /* @__PURE__ */ ref('panel'),
        'aria-label': (_: SidebarView, options: Options) => getSidebarOptionLabels(options).sidebar,
        hidden: (state: SidebarView, options: Options) =>
          on(state.drawer || visualOf(state, options).hidden),
        'data-resizing': (state: SidebarView) => on(state.resizing),
        ...modeAttrs,
      },
      on: {
        keydown: (event, part) => (part.api as SidebarApi).handleKey(event),
        pointerdown: (event, part) =>
          (part.api as SidebarApi).startDrag(event, part.el as HTMLElement),
      },
      bind: (el, part) => (part.api as SidebarApi).attachHandle(el as HTMLElement),
      state: modeState,
    }),
    swipeArea: slot({
      attrs: {
        role: 'presentation',
        'aria-hidden': 'true',
        hidden: (state: SidebarView, options: Options) =>
          on(!state.drawer || drawerOpenOf(state, options)),
        'data-side': (_: SidebarView, options: Options) => options.side,
      },
      on: areaOn as never,
      bind: (el, part) => (part.api as SidebarApi).attachSwipeArea(el as HTMLElement),
      state: modeState,
    }),
    header: slot({ state: modeState }),
    content: slot({
      bind: (el, part) => (part.api as SidebarApi).attachContent(el as HTMLElement),
      state: modeState,
    }),
    footer: slot({ state: modeState }),
    nav: slot({
      on: { keydown: (event, part) => (part.api as SidebarApi).navKey(event, part.el) },
      state: modeState,
    }),
    menu: slot({
      bind: (el, part) => (part.api as SidebarApi).attachMenu(el as HTMLElement),
      state: modeState,
    }),
  }),
})

const separatorOf = (state: SidebarView, options: Options) =>
  getSidebarSeparatorValues({
    open: state.open,
    collapsedTo: collapsedToOf(state, options),
    width: state.width,
    bounds: boundsOf(state, options),
    railWidth: state.railWidth,
    labels: getSidebarOptionLabels(options),
  })

/** The element each part of the Root renders as (`scripts/ui/gen-parts.ts`). */
export const sidebarTags = {
  root: 'div',
  trigger: 'button',
  panel: 'div',
  close: 'button',
  resizeHandle: 'div',
  swipeArea: 'div',
  header: 'div',
  content: 'div',
  footer: 'div',
  nav: 'nav',
  menu: 'ul',
} as const

// ---------------------------------------------------------------------------------------------
// Sections: a Group and a MenuItem are Collapsibles linked to the Root
// ---------------------------------------------------------------------------------------------

type SidebarLink = Linked<typeof sidebarPrimitive>
/** The state a Group's and a MenuItem's parts read. */
export interface SidebarSectionView {
  readonly open: boolean
  readonly sidebar: SidebarLink | undefined
  readonly element: Element | undefined
}

const railOf = (sidebar: SidebarLink | undefined) =>
  sidebar
    ? visualOf(sidebar.state as unknown as SidebarView, sidebar.options as unknown as Options).rail
    : false
const sidebarApiOf = (sidebar: SidebarLink | undefined) =>
  sidebar?.instance.host.env === 'browser' ? (sidebar.instance.api as SidebarApi) : undefined

const sectionOptions = {
  open: /* @__PURE__ */ opt.boolean({
    controlled: true,
    default: false,
    reasons: [REASONS.triggerPress, REASONS.none],
    doc: 'Whether the inline submenu is shown.',
  }),
  sidebar: /* @__PURE__ */ opt.value<AnyInstance | undefined>({ internal: true }),
  renderer: /* @__PURE__ */ opt.value<CollapsibleRenderer | undefined>({ internal: true }),
}

const groupOptions = /* @__PURE__ */ defineOptions({
  ...sectionOptions,
  open: /* @__PURE__ */ opt.boolean({
    controlled: true,
    default: true,
    reasons: [REASONS.triggerPress, REASONS.none],
    doc: 'Whether the group shows its items, when it has a GroupTrigger.',
  }),
})
type GroupOptions = ResolvedOptions<typeof groupOptions>

const sectionState = (options: { sidebar?: AnyInstance | undefined }, open: boolean) => ({
  // The Root's own type, linked here, is too large for the declarations to name twice.
  sidebar: {
    ...linked<Primitive>(),
    initial: options.sidebar,
  } as unknown as ReturnType<typeof linked<Primitive>>,
  element: undefined as Element | undefined,
  ...collapsiblePanelState(open),
})

const changeSection = (
  context: Context<any, any>,
  open: boolean,
  reason: string,
  event: Event | undefined,
  beforeWrite: (() => void) | undefined,
) => changeOf(context)('open', open, { reason, event, beforeWrite })

// In the rail a group never hides its items.
const GROUP: CollapsibleKind = {
  open: (state: SidebarSectionView) => state.open || railOf(state.sidebar),
  flags: (_, __, props) => props,
  uncontrolled: (context) => context.options.open === undefined,
  change: changeSection,
}

const sectionPanelAttrs = (kind: CollapsibleKind) => ({
  'data-open': (state: SidebarSectionView, options: unknown) => on(kind.open(state, options)),
  'data-closed': (state: SidebarSectionView, options: unknown) => on(!kind.open(state, options)),
  'data-starting-style': (state: SidebarSectionView, options: unknown, props: Props) => {
    const render = panelRenderOf(kind, state, options, props)
    return on(render.transitionStatus === 'starting' || render.shouldPersistHiddenTransitionStyles)
  },
  'data-ending-style': (state: SidebarSectionView, options: unknown, props: Props) =>
    on(panelRenderOf(kind, state, options, props).transitionStatus === 'ending'),
  hidden: (state: SidebarSectionView, options: unknown, props: Props) =>
    on(panelRenderOf(kind, state, options, props).hidden),
  style: (state: SidebarSectionView, options: unknown, props: Props) => {
    const { dimensions } = panelRenderOf(kind, state, options, props)
    return (
      `--collapsible-panel-height:${panelSizeOf(dimensions.height)};` +
      `--collapsible-panel-width:${panelSizeOf(dimensions.width)}`
    )
  },
})

const panelProps = {
  hiddenUntilFound: /* @__PURE__ */ opt.boolean({
    default: true,
    doc: "Allows the browser's built-in page search to find and expand the hidden items.",
  }),
  keepMounted: /* @__PURE__ */ opt.boolean({
    default: false,
    doc: 'Whether to keep the element in the DOM while it is hidden.',
  }),
}

const sectionState$ = (kind: CollapsibleKind) => (state: any, options: any) => ({
  open: kind.open(state, options),
  rail: railOf((state as SidebarSectionView).sidebar),
})

/**
 * A Sidebar.Group as a primitive: the `group` (named by its label), its label, an optional
 * trigger that shows and hides its content (a Collapsible), and an action. In the rail its
 * content always shows and its trigger is hidden.
 */
export const sidebarGroupPrimitive = /* @__PURE__ */ definePrimitive({
  name: 'sidebar-group',
  options: groupOptions,
  uses: [
    { name: 'collapsible', capability: { name: 'collapsible', slots: ['content'] } },
    /* @__PURE__ */ pressable({
      slot: 'trigger',
      disabled: () => false,
      native: (_: unknown, props: { nativeButton?: boolean | undefined }) =>
        props.nativeButton ?? true,
    }),
  ],
  state: (options: GroupOptions & { defaultOpen?: boolean | undefined }) =>
    sectionState(options, Boolean(options.open ?? options.defaultOpen ?? true)),
  api: (context): CollapsibleApi => collapsibleApi(GROUP)(context),
  slots: (slot) => ({
    root: slot({
      attrs: {
        role: 'group',
        'aria-labelledby': /* @__PURE__ */ ref('label'),
        'data-open': (state, options) => on(GROUP.open(state, options)),
        'data-closed': (state, options) => on(!GROUP.open(state, options)),
        'data-rail': (state) => on(railOf((state as unknown as SidebarSectionView).sidebar)),
      },
      bind: (el, part) => (part.api as CollapsibleApi).attachRoot(el, part),
      state: sectionState$(GROUP),
    }),
    label: slot({
      attrs: {
        'data-rail': (state) => on(railOf((state as unknown as SidebarSectionView).sidebar)),
      },
      state: sectionState$(GROUP),
    }),
    trigger: slot({
      props: buttonProps,
      attrs: {
        'aria-expanded': (state) => String((state as unknown as SidebarSectionView).open),
        'aria-controls': /* @__PURE__ */ ref('content', undefined, (state) =>
          Boolean((state as unknown as SidebarSectionView).open),
        ),
        'data-panel-open': (state) => on((state as unknown as SidebarSectionView).open),
        hidden: (state) => on(railOf((state as unknown as SidebarSectionView).sidebar)),
      },
      press: ({ api }, event) => (api as CollapsibleApi).toggle(event),
      state: (state) => ({
        open: (state as unknown as SidebarSectionView).open,
        rail: railOf((state as unknown as SidebarSectionView).sidebar),
      }),
    }),
    content: slot({
      props: panelProps,
      attrs: sectionPanelAttrs(GROUP) as never,
      present: (state, options, props) => panelRenderOf(GROUP, state, options, props).shouldRender,
      bind: (el, part) => (part.api as CollapsibleApi).attachPanel(el as HTMLElement, part),
      state: sectionState$(GROUP),
    }),
    action: slot({
      props: buttonProps,
      attrs: {
        ...buttonAttrs,
        'data-rail': (state) => on(railOf((state as unknown as SidebarSectionView).sidebar)),
      },
      state: sectionState$(GROUP),
    }),
  }),
})

export const sidebarGroupTags = {
  root: 'div',
  label: 'div',
  trigger: 'button',
  content: 'div',
  action: 'button',
} as const

const itemOptions = /* @__PURE__ */ defineOptions(sectionOptions)
type ItemOptions = ResolvedOptions<typeof itemOptions>

/** The state a MenuItem's parts read. */
export interface SidebarMenuItemView extends SidebarSectionView {
  readonly flyout: boolean
  readonly active: boolean
}

const flyoutOf = (state: SidebarMenuItemView) => railOf(state.sidebar) && state.flyout
// The rail shows a submenu as a flyout of its own open state, so the inline one is kept.
const ITEM: CollapsibleKind = {
  open: (state: SidebarMenuItemView) => (railOf(state.sidebar) ? state.flyout : state.open),
  flags: (_, __, props) => props,
  uncontrolled: (context) =>
    railOf((context.state as SidebarMenuItemView).sidebar) || context.options.open === undefined,
  change(context, open, reason, event, beforeWrite) {
    if (railOf((context.state as SidebarMenuItemView).sidebar)) {
      beforeWrite?.()
      context.set('flyout', open)
      return true
    }
    return changeSection(context, open, reason, event, beforeWrite)
  },
}

const currentWithin = (state: SidebarMenuItemView) => {
  const element = state.element
  const sidebar = state.sidebar?.state as unknown as SidebarView | undefined
  if (!element || !sidebar || ITEM.open(state, undefined)) return false
  return sidebar.current.some(
    (each) => each !== element && contains(element, each) && !isOwnButton(element, each),
  )
}
const isOwnButton = (item: Element, button: Element) =>
  closest(button.parentElement, '[data-slot="sidebar-menu-item"]') === item

export interface SidebarMenuItemApi extends CollapsibleApi {
  attachItem(element: Element, part: PartContext): () => void
  /** A MenuButton's element and its `active` prop. */
  attachButton(element: Element, part: PartContext): () => void
  attachSubmenu(element: HTMLElement, part: PartContext): () => void
  submenuKey(event: KeyboardEvent): void
}

const itemApi = /* @__PURE__ */ collapsibleApi(ITEM)

const itemApis = new WeakMap<AnyInstance, SidebarMenuItemApi>()

// Cached per instance: a renderer that ends and starts the effects again (React's StrictMode)
// builds the api anew while the parts stay bound to the one they had.
function createItemApi(context: Context<any, any>): SidebarMenuItemApi {
  const api = itemApi(context)
  const { instance } = context
  const state = context.state as unknown as SidebarMenuItemView
  const set = context.set as (key: string, value: unknown) => void
  let item: Element | null = null
  const triggers: HTMLElement[] = []
  const closeFlyout = () => {
    if (state.flyout) set('flyout', false)
  }
  return {
    ...api,
    attachItem(element, part) {
      item = element
      set('element', element)
      const stopRoot = api.attachRoot(element, part)
      const focusout = (event: Event) => {
        const next = (event as FocusEvent).relatedTarget as Element | null
        if (state.flyout && next && !contains(element, next)) {
          closeFlyout()
        }
      }
      const doc = ownerDocument(element)
      const press = (event: Event) => {
        if (state.flyout && !contains(element, event.target as Element)) {
          closeFlyout()
        }
      }
      element.addEventListener('focusout', focusout)
      doc.addEventListener('pointerdown', press, true)
      // Leaving the rail closes the flyout.
      const stopRail = instance.watch((tracker) => {
        const view = instance.view(tracker).state as unknown as SidebarMenuItemView
        if (!railOf(view.sidebar) && view.flyout) set('flyout', false)
      })
      return () => {
        stopRoot()
        stopRail()
        element.removeEventListener('focusout', focusout)
        doc.removeEventListener('pointerdown', press, true)
        if (state.element === element) set('element', undefined)
        if (item === element) item = null
      }
    },
    attachButton(element, part) {
      let release: (() => void) | undefined
      const sync = () => {
        const active = Boolean(part.props.active)
        if (active !== state.active) set('active', active)
        const sidebar = sidebarApiOf(state.sidebar)
        if (active && !release && sidebar) release = sidebar.registerCurrent(element)
        else if (!active && release) {
          release()
          release = undefined
        }
      }
      sync()
      const stop = part.watchProps?.(sync)
      return () => {
        stop?.()
        release?.()
        if (state.active) set('active', false)
      }
    },
    attachSubmenu(element, part) {
      const stopPanel = api.attachPanel(element, part)
      const stopPlace = instance.watch((tracker) => {
        const view = instance.view(tracker).state as unknown as SidebarMenuItemView
        const trigger = triggers.filter((each) => each.isConnected).pop()
        if (!flyoutOf(view) || !trigger) {
          element.style.removeProperty('--sidebar-flyout-top')
          element.style.removeProperty('--sidebar-flyout-left')
          return
        }
        const box = trigger.getBoundingClientRect()
        const panelBox = closest(trigger, '[data-slot="sidebar-panel"]')?.getBoundingClientRect()
        const rtl = isRtl(trigger)
        element.style.setProperty('--sidebar-flyout-top', `${Math.round(box.top)}px`)
        element.style.setProperty(
          '--sidebar-flyout-left',
          `${Math.round(rtl ? (panelBox?.left ?? box.left) : (panelBox?.right ?? box.right))}px`,
        )
      })
      return () => {
        stopPlace()
        stopPanel()
      }
    },
    submenuKey(event) {
      if (event.key !== 'Escape' || !state.flyout) return
      event.preventDefault()
      event.stopPropagation()
      closeFlyout()
      triggers
        .filter((each) => each.isConnected)
        .pop()
        ?.focus()
    },
    attachTrigger(element: HTMLElement) {
      triggers.push(element)
      return () => {
        triggers.splice(triggers.indexOf(element), 1)
      }
    },
  } as SidebarMenuItemApi
}

/**
 * A Sidebar.MenuItem as a primitive: the item (`li`), its button (a link, `aria-current="page"`
 * while `active`, named by its label and described by its badge), its label, badge and action,
 * and a submenu trigger and submenu (a Collapsible inline, a flyout in the rail that Escape, a
 * press outside and focus leaving the item close).
 */
export const sidebarMenuItemPrimitive = /* @__PURE__ */ definePrimitive({
  name: 'sidebar-menu-item',
  options: itemOptions,
  uses: [
    { name: 'collapsible', capability: { name: 'collapsible', slots: ['submenu'] } },
    /* @__PURE__ */ pressable({
      slot: 'submenuTrigger',
      disabled: () => false,
      native: (_: unknown, props: { nativeButton?: boolean | undefined }) =>
        props.nativeButton ?? true,
    }),
  ],
  state: (options: ItemOptions & { defaultOpen?: boolean | undefined }) => ({
    ...sectionState(options, Boolean(options.open ?? options.defaultOpen)),
    flyout: false,
    active: false,
  }),
  api: (context): SidebarMenuItemApi => {
    let made = itemApis.get(context.instance)
    if (!made) itemApis.set(context.instance, (made = createItemApi(context)))
    return made
  },
  slots: (slot) => ({
    root: slot({
      attrs: {
        'data-active': (state) => on((state as unknown as SidebarMenuItemView).active),
        'data-current-within': (state) =>
          on(currentWithin(state as unknown as SidebarMenuItemView)),
        'data-open': (state, options) => on(ITEM.open(state, options)),
        'data-rail': (state) => on(railOf((state as unknown as SidebarMenuItemView).sidebar)),
      },
      on: { keydown: (event, part) => (part.api as SidebarMenuItemApi).submenuKey(event) },
      bind: (el, part) => (part.api as SidebarMenuItemApi).attachItem(el, part),
      state: (state, options) => ({
        open: ITEM.open(state, options),
        active: (state as unknown as SidebarMenuItemView).active,
        rail: railOf((state as unknown as SidebarMenuItemView).sidebar),
      }),
    }),
    button: slot({
      props: {
        active: /* @__PURE__ */ opt.boolean({
          default: false,
          doc: 'Whether the item is the current page: it gets `aria-current="page"`.',
        }),
      },
      attrs: {
        'aria-current': (_, __, props) => (props.active ? 'page' : undefined),
        'aria-labelledby': /* @__PURE__ */ ref('label'),
        // A server cannot tell whether a Badge follows: it is named once the item binds.
        'aria-describedby': /* @__PURE__ */ ref('badge', undefined, (state) =>
          Boolean((state as unknown as SidebarMenuItemView).element),
        ),
        'data-active': (_, __, props) => on(props.active),
        'data-rail': (state) => on(railOf((state as unknown as SidebarMenuItemView).sidebar)),
      },
      on: {
        click: (event, part) =>
          sidebarApiOf((part.state as unknown as SidebarMenuItemView).sidebar)?.navigate(
            event,
            part.el,
          ),
      },
      bind: (el, part) => (part.api as SidebarMenuItemApi).attachButton(el, part),
      state: (state, _, props) => ({
        active: Boolean(props.active),
        rail: railOf((state as unknown as SidebarMenuItemView).sidebar),
      }),
    }),
    label: slot({
      attrs: {
        'data-rail': (state) => on(railOf((state as unknown as SidebarMenuItemView).sidebar)),
      },
      state: (state) => ({ rail: railOf((state as unknown as SidebarMenuItemView).sidebar) }),
    }),
    badge: slot({
      attrs: {
        'data-rail': (state) => on(railOf((state as unknown as SidebarMenuItemView).sidebar)),
      },
      state: (state) => ({ rail: railOf((state as unknown as SidebarMenuItemView).sidebar) }),
    }),
    action: slot({
      props: buttonProps,
      attrs: {
        ...buttonAttrs,
        hidden: (state) => on(railOf((state as unknown as SidebarMenuItemView).sidebar)),
      },
      state: (state) => ({ rail: railOf((state as unknown as SidebarMenuItemView).sidebar) }),
    }),
    submenuTrigger: slot({
      props: buttonProps,
      attrs: {
        'aria-expanded': (state, options) => String(ITEM.open(state, options)),
        'aria-controls': /* @__PURE__ */ ref('submenu', undefined, (state, options) =>
          ITEM.open(state, options),
        ),
        'aria-labelledby': /* @__PURE__ */ ref(['submenuTrigger', 'label'], undefined, (state) =>
          Boolean((state as unknown as SidebarMenuItemView).element),
        ),
        'data-panel-open': (state, options) => on(ITEM.open(state, options)),
        'data-rail': (state) => on(railOf((state as unknown as SidebarMenuItemView).sidebar)),
      },
      press: ({ api }, event) => (api as CollapsibleApi).toggle(event),
      bind: (el, part) =>
        (
          part.api as SidebarMenuItemApi & { attachTrigger(el: HTMLElement): () => void }
        ).attachTrigger(el as HTMLElement),
      state: (state, options) => ({
        open: ITEM.open(state, options),
        rail: railOf((state as unknown as SidebarMenuItemView).sidebar),
      }),
    }),
    submenu: slot({
      props: panelProps,
      attrs: {
        ...(sectionPanelAttrs(ITEM) as object),
        'data-flyout': (state: SidebarMenuItemView) => on(flyoutOf(state)),
      } as never,
      present: (state, options, props) => panelRenderOf(ITEM, state, options, props).shouldRender,
      bind: (el, part) => (part.api as SidebarMenuItemApi).attachSubmenu(el as HTMLElement, part),
      state: (state, options) => ({
        open: ITEM.open(state, options),
        flyout: flyoutOf(state as unknown as SidebarMenuItemView),
      }),
    }),
  }),
})

export const sidebarMenuItemTags = {
  root: 'li',
  button: 'a',
  label: 'span',
  badge: 'span',
  action: 'button',
  submenuTrigger: 'button',
  submenu: 'div',
} as const

// ---------------------------------------------------------------------------------------------
// Handle
// ---------------------------------------------------------------------------------------------

/**
 * Toggles a Sidebar from outside its Root. Create one with `Sidebar.createHandle()` and pass it
 * to the Root's `handle`; its methods do nothing while no Root uses it.
 */
export class SidebarHandle {
  private instance: AnyInstance | null = null
  private actions: SidebarActions | null = null
  private readonly listeners = new Set<() => void>()

  /** Attaches a Root; returns the detach. */
  attach(instance: AnyInstance, actions: SidebarActions) {
    this.instance = instance
    this.actions = actions
    const stop = instance.watch((tracker) => {
      void (instance.view(tracker).state as { open?: unknown }).open
      void (instance.view(tracker).state as { drawerOpenState?: unknown }).drawerOpenState
      for (const listener of Array.from(this.listeners)) listener()
    })
    return () => {
      stop()
      if (this.instance === instance) {
        this.instance = null
        this.actions = null
      }
    }
  }

  /** Expands or collapses the sidebar, or opens or closes the drawer. */
  toggle() {
    this.actions?.toggle()
  }

  open() {
    this.actions?.open()
  }

  close() {
    this.actions?.close()
  }

  /** Whether the sidebar is expanded, or the drawer open in drawer mode. */
  get isOpen() {
    const instance = this.instance
    if (!instance) return false
    return visualOf(
      instance.state as unknown as SidebarView,
      instance.options as unknown as Options,
    ).open
  }

  /** Calls `listener` when `isOpen` may have changed; returns the unsubscribe. */
  subscribe(listener: () => void) {
    this.listeners.add(listener)
    return () => {
      this.listeners.delete(listener)
    }
  }
}

/** Creates a handle that toggles a Sidebar.Root from outside it. */
export function createSidebarHandle(): SidebarHandle {
  return new SidebarHandle()
}

export type { SidebarCollapsedTo, SidebarSide, SidebarStorage, SidebarWidthBounds }
export type { SidebarSectionChangeEventDetails }

/** The values the server HTML state space renders (`scripts/ui/ssr-html/ssr-html-derive.ts`). */
export const sidebarSamples = {
  defaultWidth: [undefined, 320],
}

export const sidebarTree: PartTree = {
  component: 'Sidebar',
  root: {
    part: 'Root',
    options: true,
    children: [
      { part: 'Trigger', children: ['Toggle'] },
      {
        part: 'Panel',
        children: [
          { part: 'Header', children: ['Acme'] },
          {
            part: 'Content',
            children: [
              {
                part: 'Nav',
                props: { 'aria-label': 'Main' },
                children: [
                  {
                    part: 'Group',
                    children: [
                      { part: 'GroupLabel', children: ['Platform'] },
                      { part: 'GroupTrigger', children: ['Toggle'] },
                      { part: 'GroupAction', children: ['Add'] },
                      {
                        part: 'GroupContent',
                        children: [
                          {
                            part: 'Menu',
                            children: [
                              {
                                part: 'MenuItem',
                                children: [
                                  {
                                    part: 'MenuButton',
                                    props: { href: '#home', active: true },
                                    children: [{ part: 'MenuLabel', children: ['Home'] }],
                                  },
                                  { part: 'MenuBadge', children: ['3'] },
                                  { part: 'MenuAction', children: ['More'] },
                                ],
                              },
                              {
                                part: 'MenuItem',
                                props: { defaultOpen: true },
                                children: [
                                  {
                                    part: 'SubmenuTrigger',
                                    children: [{ part: 'MenuLabel', children: ['Settings'] }],
                                  },
                                  {
                                    part: 'Submenu',
                                    children: [
                                      {
                                        part: 'Menu',
                                        children: [
                                          {
                                            part: 'MenuItem',
                                            children: [
                                              {
                                                part: 'MenuButton',
                                                props: { href: '#profile' },
                                                children: [
                                                  { part: 'MenuLabel', children: ['Profile'] },
                                                ],
                                              },
                                            ],
                                          },
                                        ],
                                      },
                                    ],
                                  },
                                ],
                              },
                            ],
                          },
                        ],
                      },
                    ],
                  },
                ],
              },
            ],
          },
          { part: 'Footer', children: ['Account'] },
          { part: 'Close', children: ['Close'] },
        ],
      },
      { part: 'ResizeHandle' },
      { part: 'SwipeArea' },
    ],
  },
}
