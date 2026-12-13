import {
  autoUpdate,
  computePosition,
  flip,
  limitShift,
  offset,
  shift,
  size,
} from '@floating-ui/dom'
import { activeElement, contains } from '@hamur/ui-utils/shadowDom'
import { warn } from '@hamur/ui-utils/warn'
import { Dismiss } from './dismiss'
import { FocusManager } from './focusManager'
import type { FocusManagerParams, FocusOption } from './focusManager'
import {
  createAnchorMiddleware,
  getPhysicalSide,
  resolveCollisionPadding,
} from './anchorPositioning'
import type { Align, Side } from './anchorPositioning'
import { connectHoverOpenChange, connectHoverPopup, connectHoverTrigger } from './hoverInteractions'
import { getHoverIntent } from './hoverIntent'
import { safePolygon } from './safePolygon'
import { SCROLL_LOCKER } from './scrollLock'
import { Timeout } from './timeout'
import type { PopupEvents, TransitionStatus } from './types'
import type { PopupTriggerMap } from './popupTriggerMap'
import type { PopupBehavior } from './popup-presets'

/** The open-change event the modules hear (`FocusManager`, `HoverIntent`, `Dismiss`). */
export interface PopupOpenChange {
  readonly open: boolean
  readonly reason: string
  readonly nativeEvent: Event
  readonly nested: boolean
  readonly triggerElement: Element | undefined
}

/** The store shape `dom/src/popups`' modules read, which the layer builds once per popup. */
export interface PopupInteractionStore {
  readonly context: {
    readonly events: PopupEvents
    readonly triggerElements: PopupTriggerMap
    /** Elements that count as inside: the popup's open nested layers. */
    readonly insideElements: Iterable<Element>
    readonly positioning: undefined
    insideReactTree: boolean
    openEvent: Event | undefined
    nested: boolean
  }
  select(key: 'open'): boolean
  select(key: 'transitionStatus'): TransitionStatus
  select(key: 'positionerElement' | 'popupElement'): HTMLElement | null
  select(key: 'anchorElement'): Element | null
  setOpen(
    open: boolean,
    details: { reason: string; event?: Event | undefined; trigger?: Element | undefined },
  ): void
}

/** Where the popup is placed, read through a getter so a change applies while open. */
export interface PopupPosition {
  side?: Side | undefined
  align?: Align | undefined
  sideOffset?: number | undefined
  alignOffset?: number | undefined
  collisionPadding?: number | undefined
  strategy?: 'absolute' | 'fixed' | undefined
  rtl?: boolean | undefined
}

/** What the popup slot's `bind` passes to `popup.bind`. */
export interface PopupBindOptions {
  position?: (() => PopupPosition) | undefined
  /** The element to place the popup against; the active trigger when absent. */
  anchor?: (() => Element | null) | undefined
  initialFocus?: (() => FocusOption) | undefined
  finalFocus?: (() => FocusOption) | undefined
}

/** The typed object a feature receives: the only way a feature reaches the popup. */
export interface PopupFeatureContext {
  readonly store: PopupInteractionStore
  readonly behavior: Readonly<PopupBehavior>
  /** The bind options the popup element was bound with. */
  bindOptions(): PopupBindOptions
  /** The open nested layers' elements and the popup's own inside elements. */
  insideElements(): Element[]
  /** The open-change interaction type (`null` for the api or a controlled `open`). */
  openInteractionType(): string | null
  /** The layer number for `Dismiss`' Escape order. */
  layer(): number
}

/**
 * What a feature does at each step of the open path. `connect` and `release` bracket the open
 * (and a reopen during the exit); `hide` runs at the edge into `closed`.
 */
export interface PopupFeatureInstance {
  /** A trigger bound (only once the instance is awake). Returns its cleanup. */
  trigger?(element: HTMLElement): (() => void) | void
  /** The popup element bound, opened from `closed`. */
  open?(element: HTMLElement): void
  /** The popup element bound and open, from `closed` or again from `closing`. */
  connect?(element: HTMLElement): void
  /** The close started. */
  release?(): void
  /** The edge into `closed`. */
  hide?(): void
  openChange?(change: PopupOpenChange): void
  /** Placed again: a position getter's value changed. */
  reposition?(): void
  dispose?(): void
}

/** A module a preset imports, so a page without it ships none of its code. */
export interface PopupFeature {
  readonly name: string
  setup(context: PopupFeatureContext): PopupFeatureInstance
}

const join = (cleanups: (() => void)[]) => () => {
  for (const cleanup of cleanups.splice(0).reverse()) {
    cleanup()
  }
}

/** Outside presses, through `Dismiss` (Escape is the layer stack's). */
export const dismissFeature: PopupFeature = {
  name: 'dismiss',
  setup({ store, behavior, layer }) {
    const timing = behavior.outsidePress
    const dismiss = new Dismiss(() => ({
      store,
      tree: null,
      open: store.select('open'),
      enabled: timing !== false,
      escapeKey: false,
      outsidePress: timing !== false,
      outsidePressEvent: timing === false ? 'sloppy' : timing,
      referencePress: () => false,
      bubbles: undefined,
    }))
    let cleanup: (() => void) | void
    return {
      connect(element) {
        cleanup = dismiss.connect(element, layer())
      },
      release() {
        cleanup?.()
        cleanup = undefined
      },
      openChange: (change) => dismiss.handleOpenChange(change),
      dispose() {
        cleanup?.()
        dismiss.dispose()
      },
    }
  },
}

/**
 * Focus through `FocusManager`: focus on open, the return chain (`finalFocus`, the trigger, the
 * element focused before opening), the Tab modes, close on blur, and the outside marked while
 * trapped.
 */
export const focusFeature: PopupFeature = {
  name: 'focus',
  setup(context) {
    const { store, behavior } = context
    const trap = behavior.tab === 'trap'
    const ref = <T>(read: () => T) => ({
      get current() {
        return read()
      },
    })
    const params = (): FocusManagerParams => ({
      store,
      tree: null,
      portalContext: null,
      disabled: false,
      open: store.select('open'),
      domReference: store.select('anchorElement'),
      floating: store.select('popupElement'),
      ignoreInitialFocus: !behavior.focusOnOpen,
      modal: trap,
      closeOnFocusOut: behavior.closeOnBlur,
      restoreFocus: false,
      nextFocusableElement: undefined,
      previousFocusableElement: undefined,
      getInsideElements: context.insideElements,
      initialFocusRef: ref(() =>
        behavior.focusOnOpen ? (context.bindOptions().initialFocus?.() ?? true) : false,
      ),
      returnFocusRef: ref(() =>
        behavior.focusReturn ? (context.bindOptions().finalFocus?.() ?? true) : false,
      ),
      explicitReturnFocusRef: ref(() => undefined),
      openInteractionTypeRef: ref(() => context.openInteractionType() as never),
      openRef: ref(() => store.select('open')),
    })
    const manager = new FocusManager(params)
    const modal: (() => void)[] = []
    const shown: (() => void)[] = []
    const guards: HTMLElement[] = []

    const guard = (element: HTMLElement, onFocus: (event: FocusEvent) => void) => {
      const span = element.ownerDocument.createElement('span')
      span.setAttribute('tabindex', '0')
      span.setAttribute('aria-hidden', 'true')
      span.setAttribute('data-base-ui-focus-guard', '')
      span.style.cssText =
        'position:fixed;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap'
      span.addEventListener('focusin', onFocus)
      guards.push(span)
      return span
    }

    return {
      open(element) {
        if (behavior.tab === 'native' && !behavior.closeOnBlur) {
          return
        }
        if (trap) {
          const before = guard(element, manager.handleBeforeGuardFocus)
          const after = guard(element, manager.handleAfterGuardFocus)
          element.before(before)
          element.after(after)
          manager.beforeGuardRef.current = before
          manager.afterGuardRef.current = after
        }
        shown.push(manager.connectReturnFocus() ?? (() => {}))
        shown.push(manager.connectTabIndex() ?? (() => {}))
        if (behavior.focusOnOpen) {
          manager.focusInitialElement()
        }
      },
      connect() {
        if (behavior.tab === 'native' && !behavior.closeOnBlur) {
          return
        }
        modal.push(manager.connectInteractionTracking() ?? (() => {}))
        modal.push(manager.connectFocusOut() ?? (() => {}))
        if (trap) {
          modal.push(manager.connectAriaHidden() ?? (() => {}))
          modal.push(manager.connectTabTrap() ?? (() => {}))
        }
      },
      release: join(modal),
      hide() {
        join(shown)()
        for (const span of guards.splice(0)) {
          span.remove()
        }
        manager.beforeGuardRef.current = null
        manager.afterGuardRef.current = null
      },
      dispose() {
        join(modal)()
        manager.dispose()
      },
    }
  },
}

/** The page's scroll lock while a `modal: true` popup is open; it stays until unmount. */
export const scrollLockFeature: PopupFeature = {
  name: 'scrollLock',
  setup({ behavior }) {
    let release: (() => void) | undefined
    const unlock = () => {
      release?.()
      release = undefined
    }
    return {
      open(element) {
        if (behavior.modal === true && !release) {
          release = SCROLL_LOCKER.acquire(element)
        }
      },
      hide: unlock,
      dispose: unlock,
    }
  },
}

/** Hover opening through `HoverIntent`, with the safe polygon when the preset asks for it. */
export const hoverFeature: PopupFeature = {
  name: 'hover',
  setup({ store, behavior }) {
    const hover = behavior.hover
    if (!hover) {
      return {}
    }
    const intent = getHoverIntent(store)
    const isHoverCloseActive = { current: false }
    const stopOpenChange = connectHoverOpenChange(store.context.events, intent, isHoverCloseActive)
    const handleClose = hover.safePolygon ? safePolygon() : null
    let popupCleanup: (() => void) | undefined
    return {
      trigger(element) {
        return connectHoverTrigger(
          intent,
          element,
          {
            delay: { current: { open: hover.delay, close: hover.closeDelay } },
            restMs: { current: 0 },
            handleClose: { current: handleClose },
            enabled: { current: true },
            isHoverCloseActive,
            triggerElementRef: { current: element },
            mouseOnly: false,
            tree: null,
            shouldOpen: () => true,
          },
          false,
          false,
        )
      },
      connect(element) {
        popupCleanup = connectHoverPopup({
          intent,
          store,
          tree: null,
          parentId: null,
          floating: element,
          closeDelay: hover.closeDelay,
          nodeId: undefined,
          childClosedTimeout: new Timeout(),
        })
      },
      release() {
        popupCleanup?.()
        popupCleanup = undefined
      },
      hide: () => intent.reset(),
      dispose() {
        popupCleanup?.()
        stopOpenChange()
        intent.cancel()
      },
    }
  },
}

const FACTORIES = { offset, flip, shift, limitShift, size }

/** Positioning on Floating UI through dom's anchor middleware; the getter is read on each pass. */
export const positionFeature: PopupFeature = {
  name: 'position',
  setup({ store, bindOptions }) {
    let stop: (() => void) | undefined
    const update = (element: HTMLElement) => {
      const anchor = bindOptions().anchor?.() ?? store.select('anchorElement')
      if (!anchor) {
        return
      }
      const position = bindOptions().position?.() ?? {}
      const side = position.side ?? 'bottom'
      const align = position.align ?? 'center'
      const rtl = position.rtl ?? false
      const sideOffset = position.sideOffset ?? 0
      const alignOffset = position.alignOffset ?? 0
      const strategy = position.strategy ?? 'absolute'
      const middleware = createAnchorMiddleware(
        {
          sideParam: side,
          isRtl: rtl,
          sideOffset,
          sideOffsetRef: { current: sideOffset },
          alignOffsetRef: { current: alignOffset },
          sideOffsetDep: sideOffset,
          alignOffsetDep: alignOffset,
          collisionBoundary: 'clipping-ancestors',
          collisionPadding: resolveCollisionPadding(position.collisionPadding ?? 5),
          collisionAvoidanceSide: 'flip',
          collisionAvoidanceAlign: 'flip',
          collisionAvoidanceFallbackAxisSide: 'end',
          shiftCrossAxis: false,
          shiftRootBoundary: undefined,
          sticky: false,
          placementAlign: align,
          arrowPadding: 5,
          arrowElementRef: { current: null },
          mountedRef: { current: true },
          inlineMiddleware: undefined,
          adaptiveOrigin: undefined,
        },
        FACTORIES,
      )
      const physical = getPhysicalSide(side, rtl)
      const placement = (align === 'center' ? physical : `${physical}-${align}`) as never
      void computePosition(anchor, element, { placement, strategy, middleware }).then(
        ({ x, y }) => {
          if (stop) {
            Object.assign(element.style, { position: strategy, left: `${x}px`, top: `${y}px` })
          }
        },
      )
    }
    let placed: HTMLElement | undefined
    return {
      connect(element) {
        const anchor = bindOptions().anchor?.() ?? store.select('anchorElement')
        if (anchor && !stop) {
          placed = element
          stop = autoUpdate(anchor, element, () => update(element))
        }
      },
      reposition() {
        if (stop && placed) {
          update(placed)
        }
      },
      hide() {
        stop?.()
        stop = undefined
      },
      dispose() {
        stop?.()
      },
    }
  },
}

/** The top-layer elements shown, with their component, for the mixing warning. */
const shownInPlace = new Map<Element, string>()

/** A popup's placed element in place, joined to the top layer (01 · Popup layer, Top layer). */
export interface TopLayer {
  /** What the element's inline style carries before its placement. */
  /** Without `showPopover` the element is placed `fixed` in place. */
  readonly fixed: boolean
  /**
   * Shows the element while `mounted`, hides it after; each only when `:popover-open` differs.
   * Returns whether it showed the element.
   */
  sync(mounted: boolean): boolean
  /** Shows the element again, above what joined the top layer after it, the focus kept. */
  raise(): void
  release(): void
}

/** The popup's component name from its primitive's (`alert-dialog` is `AlertDialog`). */
export const componentOf = (name: string) =>
  name.replace(/(?:^|-)(\w)/g, (_, c: string) => c.toUpperCase())

/** The layers kept above each other one shown after them (a Toast viewport's), by element. */
const onTop = new Map<Element, TopLayer>()

/** Shows each layer kept on top again above `shown`, unless `shown` is inside it. */
const lift = (shown: Element) => {
  for (const [element, layer] of onTop) if (!contains(element, shown)) layer.raise()
}

/**
 * The top-layer feature: applied by the runtime when a placed element binds with no Portal bound
 * above it in its instance. `popover="manual"` is set here, never in `attrs`, so the server HTML
 * has none. `keepOnTop`: the element is shown again after each other one that joins after it.
 */
export function topLayerFeature(
  element: HTMLElement,
  component: string,
  keepOnTop = false,
): TopLayer {
  const fixed = typeof element.showPopover !== 'function'
  if (!fixed) element.setAttribute('popover', 'manual')
  const hide = () => {
    onTop.delete(element)
    if (process.env.NODE_ENV !== 'production') shownInPlace.delete(element)
    if (!fixed && element.matches(':popover-open')) element.hidePopover()
  }
  const layer: TopLayer = {
    fixed,
    sync(mounted) {
      if (!mounted) hide()
      else if (!fixed && element.isConnected && !element.matches(':popover-open')) {
        element.showPopover()
        if (keepOnTop) onTop.set(element, layer)
        else {
          if (process.env.NODE_ENV !== 'production') shownInPlace.set(element, component)
          lift(element)
        }
        return true
      }
      return false
    },
    raise() {
      if (fixed || !element.matches(':popover-open')) return
      const doc = element.ownerDocument
      const focused = activeElement(doc) as HTMLElement | null
      element.hidePopover()
      element.showPopover()
      if (focused && activeElement(doc) !== focused) focused.focus({ preventScroll: true })
      if (!keepOnTop) lift(element)
    },
    release() {
      hide()
      if (!fixed) element.removeAttribute('popover')
    },
  }
  return layer
}

export interface TopLayerGroup {
  readonly inPlace: boolean
  sync(mounted: boolean): void
  /** The placed element joins; returns the release. */
  place(element: HTMLElement): () => void
  /**
   * A backdrop joins below the placed element while it is in place, `first` below the other
   * backdrops (a modal popup's internal one); returns the release.
   */
  below(element: HTMLElement, first?: boolean): () => void
}

/**
 * The top layer of an unpositioned popup (Dialog, AlertDialog, Drawer, Spotlight): its placed
 * element (the Popup, or the Viewport around it) and the backdrops below it. The backdrops join
 * only while the placed element is in place, each shown just before it; one shown after it makes
 * the placed element shown again above it.
 */
export function topLayerGroup(component: string): TopLayerGroup {
  const below = new Map<HTMLElement, TopLayer | null>()
  let placed: TopLayer | null = null
  let mounted = false
  const layerOf = (element: HTMLElement) => topLayerFeature(element, component)
  const sync = () => {
    if (!placed) return
    let shown = false
    for (const layer of below.values()) shown = layer!.sync(mounted) || shown
    if (!placed.sync(mounted) && shown) placed.raise()
  }
  return {
    get inPlace() {
      return placed !== null
    },
    sync(next: boolean) {
      mounted = next
      sync()
    },
    /** The placed element joins; returns the release. */
    place(element: HTMLElement) {
      const layer = (placed = layerOf(element))
      for (const backdrop of below.keys()) below.set(backdrop, layerOf(backdrop))
      sync()
      return () => {
        if (placed !== layer) return
        placed = null
        layer.release()
        for (const [backdrop, joined] of below) {
          joined?.release()
          below.set(backdrop, null)
        }
      }
    },
    /**
     * A backdrop joins below the placed element while it is in place, `first` below the other
     * backdrops (a modal popup's internal one); returns the release.
     */
    below(element: HTMLElement, first = false) {
      const after = first ? Array.from(below) : []
      if (first) below.clear()
      below.set(element, placed && layerOf(element))
      for (const [backdrop, joined] of after) below.set(backdrop, joined)
      sync()
      return () => {
        below.get(element)?.release()
        below.delete(element)
      }
    },
  }
}

/** Warns in development when a portaled popup opens while an in-place one is in the top layer. */
export function warnBeneathTopLayer(element: Element, component: string) {
  if (process.env.NODE_ENV === 'production') return
  for (const [shown, other] of shownInPlace) {
    if (shown.isConnected && !contains(shown, element)) {
      warn(
        `<${component}> opened with its Portal while <${other}> is in the top layer, so it ` +
          `renders beneath <${other}>. Write <${component}> without its Portal as well, so it ` +
          'joins the top layer above it.',
      )
    }
  }
}
