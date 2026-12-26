import { composingKey } from './event'
import { isHTMLElement } from '@floating-ui/utils/dom'
import { ownerDocument, ownerWindow } from '@hamur/ui-utils/owner'
import { activeElement, closest, contains, getTarget } from '@hamur/ui-utils/shadowDom'
import {
  createChangeEventDetails,
  getNavigationMenuActivationDirection,
  NAVIGATION_MENU_TRIGGER_IDENTIFIER,
  REASONS,
  shouldSkipNavigationMenuAutoSizeSync,
} from '@hamur/ui-core'
import type { AnyInstance } from '@hamur/ui-core'
import {
  getHandleCloseContext,
  getPositionerFixedSize,
  isOutsideMenuEvent,
  NavigationMenuSizeController,
  setSharedFixedSize,
} from '../navigation-menu-size'
import type { NavigationMenuAutoSizeResetState } from '../navigation-menu-size'
import { createRovingFocus } from '../roving-focus'
import type { RovingFocus } from '../roving-focus'
import { adaptiveOrigin } from './adaptiveOriginMiddleware'
import { createAnimationsFinished } from './animations'
import { createClick, createClickState } from './click'
import type { ClickProps } from './click'
import {
  DROPDOWN_COLLISION_AVOIDANCE,
  PATIENT_CLICK_THRESHOLD,
  POPUP_COLLISION_AVOIDANCE,
} from './constants'
import { createEventEmitter } from './createEventEmitter'
import { getCssDimensions } from './cssDimensions'
import { Dismiss, DISMISS_CAPTURE_KEYS, nextOpenLayer } from './dismiss'
import { dispatchOpenChange } from './dispatchOpenChange'
import { isNativeInputArrow, isVirtualClick, stopEvent } from './event'
import { connectHoverOpenChange, connectHoverPopup } from './hoverInteractions'
import { getHoverIntent } from './hoverIntent'
import type { HoverIntent, HoverIntentTriggerOptions } from './hoverIntent'
import { navigationMenuRuntimePreset } from './popupRuntimePresets'
import { createPopupPositioner } from './popupPositioner'
import { at, createGuard, createPopupRuntime, RuntimeStore } from './popupRuntime'
import type { Cleanup, PopupKernel, PopupPart, PopupRenderer } from './popupRuntime'
import { ownerVisuallyHidden } from './portalOwner'
import { bindPortalElement } from './popupFocus'
import { PopupTriggerMap } from './popupTriggerMap'
import { safePolygon } from './safePolygon'
import { createInitialPopupStoreState, popupStoreSelectors } from './store'
import {
  disableFocusInside,
  enableFocusInside,
  getNextTabbable,
  getPreviousTabbable,
  getTabbableNearElement,
  isOutsideEvent,
} from './tabbable'
import { Frame, Timeout } from './timeout'

type Props = Record<string, any>
type Direction = 'left' | 'right' | 'up' | 'down' | null

/** What the renderer gives the runtime: the popup layer's, plus the enclosing navigation menu. */
export interface NavigationMenuRenderer extends PopupRenderer {
  /** The instance of the navigation menu this one is nested in. */
  parent?: AnyInstance | null | undefined
  /** The root's floating tree node, which its positioner and contents belong to. */
  nodeId?: string | undefined
  /** The List is the element that stands for the `ul`: the scope of the pointer-events lock, not the document. */
  listScope?: boolean | undefined
}

const blockedReturnFocusReasons = new Set<string>([
  REASONS.triggerHover,
  REASONS.outsidePress,
  REASONS.focusOut,
])

const toStyle = (style: Props) =>
  Object.entries(style)
    .map(([key, value]) => `${key.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)}:${value}`)
    .join(';')

/** The interaction store of one trigger (`useFloatingRootStore`): hover, click and dismiss read it. */
class TriggerStore {
  state = {
    open: false,
    transitionStatus: undefined as undefined,
    anchorElement: null as Element | null,
    positionerElement: null as HTMLElement | null,
    anchorOverride: null as null,
    defaultPopupId: undefined as string | undefined,
  }

  readonly context: Props

  private listeners = new Set<() => void>()

  constructor(nested: boolean, onOpenChange: (open: boolean, details: any) => void) {
    this.context = {
      onOpenChange,
      events: createEventEmitter(),
      nested,
      triggerElements: new PopupTriggerMap(),
      openEvent: undefined as Event | undefined,
    }
  }

  select(key: string): any {
    if (key === 'anchor') return this.state.anchorOverride ?? this.state.anchorElement
    return (this.state as Props)[key]
  }

  update(changes: Partial<TriggerStore['state']>) {
    let changed = false
    for (const key in changes) {
      if (!Object.is((this.state as Props)[key], (changes as Props)[key])) changed = true
    }
    if (!changed) return
    this.state = { ...this.state, ...changes }
    for (const listener of Array.from(this.listeners)) listener()
  }

  subscribe = (listener: () => void) => {
    this.listeners.add(listener)
    return () => {
      this.listeners.delete(listener)
    }
  }

  setOpen = (open: boolean, details: any) => {
    dispatchOpenChange(this.context as never, this.state.open, open, details)
    this.context.onOpenChange?.(open, details)
  }

  clearPositioning() {
    this.update({ positionerElement: null, anchorElement: null })
  }
}

const groups = new WeakMap<Element, RovingFocus>()
const navItems = new WeakSet<Element>()

/** The nearest List or Content an item navigates in. */
function groupOf(element: Element) {
  let node = element.parentElement
  while (node) {
    const group = groups.get(node)
    if (group) return group
    node = node.parentElement
  }
  return undefined
}

/** Registers an item with its group once both are in the document. */
function registerItem(element: HTMLElement) {
  navItems.add(element)
  let unregister: (() => void) | undefined
  let cancelled = false
  const attach = () => {
    if (cancelled) return
    unregister = groupOf(element)?.register(element)
  }
  queueMicrotask(attach)
  return () => {
    cancelled = true
    navItems.delete(element)
    unregister?.()
  }
}

/**
 * NavigationMenu on the popup layer (01 · Popup layer, BN-493): the value, the open path through
 * `createPopup` with `navigationMenuPreset`, one interaction store per trigger as upstream
 * (hover, click, the safe polygon), the list's dismissal, the focus guards, the shared popup size
 * and each content's own transition. The kernel state mirrors what the parts render.
 */
export function createNavigationMenuRuntime(kernel: PopupKernel) {
  const options = () => kernel.options
  const renderer = () => (options().renderer as NavigationMenuRenderer | undefined) ?? NOOP
  const flushSync = (fn: () => void) => renderer().flushSync(fn)
  const parentInstance = renderer().parent ?? null
  const nested = parentInstance != null
  const parentApi = () => (parentInstance?.api ?? null) as NavigationMenuRuntime | null
  const controlled = options().value !== undefined
  const initialValue = (controlled ? options().value : options().defaultValue) ?? null
  const initiallyOpen = initialValue != null
  const woken = initiallyOpen && !(kernel.instance.state as { open?: boolean }).open

  const store = new RuntimeStore(
    {
      ...createInitialPopupStoreState(undefined),
      open: initiallyOpen,
      mounted: initiallyOpen,
      transitionStatus: woken ? 'starting' : undefined,
      value: initialValue,
      instantType: undefined,
      adaptiveOrigin,
    } as any,
    {
      popupRef: { current: null },
      triggerElements: new PopupTriggerMap(),
      events: createEventEmitter(),
      onOpenChange: undefined,
      onOpenChangeComplete: undefined,
    },
    {
      ...popupStoreSelectors,
      instantType: () => undefined,
      anchor: (state: Props) => state.anchorOverride ?? state.anchorElement,
      anchorElement: (state: Props) => state.anchorElement,
      positionerElement: (state: Props) => state.positionerElement,
    } as any,
    {},
    flushSync,
  )

  const local = {
    popup: null as HTMLElement | null,
    positioner: null as HTMLElement | null,
    viewport: null as HTMLElement | null,
    viewportTarget: null as HTMLElement | null,
    hasPositioner: false,
    root: null as HTMLElement | null,
    activeRoot: undefined as TriggerStore | undefined,
    prevTrigger: null as Element | null | undefined,
    currentContent: null as HTMLElement | null,
    closeReason: undefined as string | undefined,
    direction: null as Direction,
    viewportInert: false,
    instant: initiallyOpen,
    resetState: {
      current: { abortController: null, owner: null } as NavigationMenuAutoSizeResetState,
    },
    guards: {
      beforeInside: null as HTMLElement | null,
      afterInside: null as HTMLElement | null,
      beforeOutside: null as HTMLElement | null,
      afterOutside: null as HTMLElement | null,
    },
  }
  const viewportListeners = new Set<() => void>()
  const notifyViewport = () => {
    for (const listener of Array.from(viewportListeners)) listener()
  }

  const value = () => store.state.value as unknown
  const isOpen = () => value() != null
  const contents = new Map<unknown, ContentRecord>()
  type ContentRecord = {
    element: HTMLElement | null
    mounted: boolean
    status: 'starting' | 'ending' | undefined
    focused: boolean
    part: PopupPart | null
    frame: Frame
    abort: AbortController | null
  }

  // The base gets the options without what the value owns: no open callback and no open-complete
  // report, and its own `actionsRef` is the value's.
  const hidden = new Set(['onOpenChange', 'actionsRef', 'open', 'triggerId'])
  const baseOptions = () =>
    new Proxy(kernel.options, {
      get(target, key) {
        if (key === 'onOpenChangeComplete') {
          return (open: boolean) => {
            if (!open) target.onOpenChangeComplete?.(false)
          }
        }
        return hidden.has(key as string) ? undefined : target[key as string]
      },
    })
  const base = createPopupRuntime(
    {
      instance: kernel.instance,
      get options() {
        return baseOptions()
      },
      set: kernel.set,
      change: kernel.change,
    },
    {
      store: store as never,
      preset: navigationMenuRuntimePreset,
      isOpen,
      syncOptions: (o) => (controlled ? closing(valueChanges(o.value ?? null)) : {}),
      instant: () => (local.instant ? '' : undefined),
      mirror: () => mirror(),
    },
  )
  const positioner = createPopupPositioner(base)
  const { effects, tree, keep } = base

  function valueChanges(next: unknown) {
    return { value: next, open: next != null } as Props
  }

  // Upstream unmounts in an effect after the closing render: the close renders its ending style
  // once before the popup layer may unmount, held until the renderer's next commit or frame.
  let held = false
  const holdFrame = new Frame()
  function closing(changes: Props) {
    if (changes.value == null && value() != null && !store.state.preventUnmountingOnClose) {
      held = true
      changes.preventUnmountingOnClose = true
      holdFrame.request(release)
    }
    return changes
  }
  // A commit flushed before the closing render, or before a leaving content's, keeps the hold.
  function closeRendered() {
    if (local.popup && !local.popup.hasAttribute('data-closed')) return false
    for (const record of contents.values()) {
      if (record.status === 'ending' && !record.element?.hasAttribute('data-ending-style')) {
        return false
      }
    }
    return true
  }
  function release() {
    holdFrame.cancel()
    if (!held) return
    held = false
    if (!isOpen()) store.set('preventUnmountingOnClose' as never, false as never)
  }

  function contentKeys(filter: (record: ContentRecord) => boolean) {
    const keys: unknown[] = []
    for (const [key, record] of contents) if (filter(record)) keys.push(key)
    return keys
  }

  function mirror() {
    kernel.set('value', value())
    kernel.set('activationDirection', isOpen() ? local.direction : null)
    kernel.set('viewportInert', local.viewportInert)
    kernel.set(
      'contentMounted',
      contentKeys((record) => record.mounted),
    )
    kernel.set(
      'contentStarting',
      contentKeys((record) => record.status === 'starting'),
    )
    kernel.set(
      'contentEnding',
      contentKeys((record) => record.status === 'ending'),
    )
    kernel.set(
      'contentFocused',
      contentKeys((record) => record.focused),
    )
    kernel.set('positioned', local.hasPositioner)
  }
  const writeMirror = () => kernel.instance.batch(mirror)

  // The value: `onValueChange` with the cancelable details and `preventUnmountOnClose`.
  function setValue(next: unknown, eventDetails: Props) {
    const current = value()
    if (next == null) local.closeReason = eventDetails.reason
    let unmountPrevented = false
    eventDetails.preventUnmountOnClose = () => {
      unmountPrevented = true
    }
    if (next !== current) options().onValueChange?.(next, eventDetails)
    if (eventDetails.isCanceled) return
    if (next == null) {
      if (current != null) {
        held = false
        store.set('preventUnmountingOnClose' as never, unmountPrevented as never)
      }
      local.direction = null
      setActiveRoot(undefined)
    }
    if (!controlled)
      store.update(unmountPrevented ? valueChanges(next) : closing(valueChanges(next)))
    if (nested && next == null && eventDetails.reason === REASONS.linkPress) {
      parentApi()?.setValue(null, eventDetails)
    }
  }

  // The positioner anchors to the active trigger, and keeps the last one through the close.
  function setActiveRoot(root: TriggerStore | undefined) {
    if (local.activeRoot === root) return
    local.activeRoot = root
    if (root) store.update({ anchorElement: root.state.anchorElement } as never)
    effects.flush()
  }

  // `actionsRef`: the root's `unmount` and `close`.
  effects.add(
    () => [options().actionsRef],
    () => {
      const ref = options().actionsRef as { current: unknown } | undefined
      if (!ref) return undefined
      ref.current = {
        unmount: base.forceUnmount,
        close: () => setValue(null, createChangeEventDetails(REASONS.imperativeAction)),
      }
      return () => {
        ref.current = null
      }
    },
  )

  // The value's change: the viewport is no longer inert.
  effects.add(
    () => [value()],
    () => {
      if (local.viewportInert) {
        local.viewportInert = false
        writeMirror()
      }
    },
  )

  // On unmount: the focus goes back to the trigger unless the close moved it on purpose.
  let wasMounted = Boolean(store.state.mounted)
  effects.add(
    () => [store.state.mounted],
    () => {
      const mounted = Boolean(store.state.mounted)
      if (mounted) {
        wasMounted = true
        return
      }
      if (!wasMounted) return
      wasMounted = false
      const popup = local.popup ?? local.viewportTarget
      const doc = ownerDocument(popup)
      const active = activeElement(doc)
      const blocked = local.closeReason ? blockedReturnFocusReasons.has(local.closeReason) : false
      if (
        !blocked &&
        isHTMLElement(local.prevTrigger) &&
        popup &&
        (active === doc.body || contains(popup, active))
      ) {
        local.prevTrigger.focus({ preventScroll: true })
        local.prevTrigger = undefined
      }
      local.direction = null
      setActiveRoot(undefined)
      store.update({ anchorElement: null } as never)
      local.currentContent = null
      local.closeReason = undefined
      // A content leaving with the popup keeps its ending style, as upstream's unmounted element.
      for (const record of contents.values()) {
        record.mounted = false
        if (!record.element || record.part?.props.keepMounted) record.status = undefined
        record.frame.cancel()
        record.abort?.abort()
      }
      writeMirror()
    },
  )

  // A closing popup keeps the size it had (`getPositionerFixedSize`).
  effects.add(
    () => [isOpen(), local.popup, local.positioner],
    () => {
      if (isOpen() || !local.popup || !local.positioner) return
      const size = getPositionerFixedSize(local.positioner)
      if (size) setSharedFixedSize(local.popup, local.positioner, size.width, size.height)
    },
  )

  // Each content's own transition (`useTransitionStatus` of the content part).
  let lastActive: unknown = null
  effects.add(
    () => [value(), store.state.mounted],
    () => {
      const active = store.state.mounted ? value() : null
      if (active != null) {
        const record = contentRecord(active)
        record.abort?.abort()
        record.abort = null
        if (!record.mounted) {
          record.mounted = true
          notifyViewport()
          record.status = 'starting'
          record.frame.request(() => {
            record.status = undefined
            writeMirror()
          })
        } else if (record.status === 'ending') {
          record.status = undefined
        }
      }
      if (lastActive != null && !Object.is(lastActive, active)) {
        const record = contents.get(lastActive)
        if (record?.mounted && store.state.mounted) endContent(record)
      }
      lastActive = active
      writeMirror()
    },
  )

  function contentRecord(key: unknown) {
    let record = contents.get(key)
    if (!record) {
      record = {
        element: null,
        mounted: false,
        status: undefined,
        focused: false,
        part: null,
        frame: new Frame(),
        abort: null,
      }
      contents.set(key, record)
    }
    return record
  }

  function endContent(record: ContentRecord) {
    record.frame.cancel()
    record.status = 'ending'
    const abort = new AbortController()
    record.abort = abort
    createAnimationsFinished({ getElement: () => record.element, flush: flushSync }).run(() => {
      record.mounted = false
      record.status = undefined
      record.abort = null
      writeMirror()
    }, abort.signal)
    if (!record.element) {
      record.mounted = false
      record.status = undefined
    }
  }

  // The list's dismissal (`useDismiss` on the active trigger's store).
  const emptyRoot = new TriggerStore(nested, () => {})
  const dismissStore = () => local.activeRoot ?? emptyRoot
  const dismiss = new Dismiss(() => ({
    store: dismissStore() as never,
    tree: tree(),
    open: dismissStore().select('open'),
    enabled: local.positioner != null || value() == null,
    escapeKey: true,
    outsidePress(event: MouseEvent | TouchEvent) {
      const target = getTarget(event) as HTMLElement | null
      return closest(target, `[${NAVIGATION_MENU_TRIGGER_IDENTIFIER}]`) === null
    },
    outsidePressEvent: 'intentional',
    referencePress: () => false,
    bubbles: undefined,
    isVirtualClick,
  }))
  const dismissReference = dismiss.getReferenceProps() as Props
  const dismissFloating = dismiss.getFloatingProps() as Props
  const reactTreeProps: Props = {}
  for (const key of DISMISS_CAPTURE_KEYS) {
    reactTreeProps[key] = (event: unknown) => dismissFloating[key]?.(event)
  }
  let listBound = 0
  const lists = new Set<Element>()
  effects.add(
    () => [listBound > 0, local.activeRoot],
    () => {
      const root = local.activeRoot
      if (!listBound || !root) return undefined
      root.context.events.on('openchange', dismiss.handleOpenChange)
      return () => root.context.events.off('openchange', dismiss.handleOpenChange)
    },
  )
  let layer = 0
  effects.add(
    () => [
      listBound > 0,
      local.activeRoot,
      local.activeRoot?.state.open,
      local.activeRoot?.state.positionerElement,
      local.positioner,
      value() == null,
      tree(),
    ],
    () => {
      const root = local.activeRoot
      if (!listBound || !root) return undefined
      layer = root.state.open ? nextOpenLayer() : 0
      return dismiss.connect(root.state.positionerElement, layer)
    },
  )

  // The list's hover popup (`useHoverPopupInteraction` on the active trigger's store).
  const childClosedTimeout = new Timeout()
  effects.add(
    () => [
      listBound > 0,
      local.activeRoot,
      local.activeRoot?.state.open,
      local.activeRoot?.state.anchorElement,
      local.activeRoot?.state.positionerElement,
      local.positioner != null || local.viewport != null || value() == null,
      parentNodeId(),
    ],
    () => {
      const root = local.activeRoot
      if (!listBound || !root) return undefined
      const intent = getHoverIntent(root, flushSync)
      if (!root.state.open) intent.reset()
      const enabled = local.positioner != null || local.viewport != null || value() == null
      if (!enabled) return undefined
      const cleanups: (() => void)[] = []
      const anchor = root.state.anchorElement
      const floating = root.state.positionerElement
      if (
        root.state.open &&
        anchor instanceof Element &&
        floating &&
        intent.blockOutsidePointerEventsForPopup(
          anchor as HTMLElement,
          floating,
          tree(),
          parentNodeId(),
        )
      ) {
        cleanups.push(() => intent.restoreOutsidePointerEvents())
      }
      cleanups.push(
        connectHoverPopup({
          intent,
          store: root as never,
          tree: tree(),
          parentId: parentNodeId(),
          floating,
          closeDelay: () => options().closeDelay ?? 50,
          nodeId: renderer().nodeId,
          childClosedTimeout,
        }),
      )
      return () => {
        for (const cleanup of cleanups.reverse()) cleanup()
      }
    },
  )

  function parentNodeId() {
    return renderer().nodeId ?? null
  }

  // The positioner's `instant` for the first frame of an initial open, and while the window resizes.
  const initialInstant = new Timeout()
  const resizeTimeout = new Timeout()
  let needsInitialInstantReset = initiallyOpen
  const setInstant = (instant: boolean) => {
    if (local.instant === instant) return
    local.instant = instant
    base.mirror()
  }

  // Triggers.
  type TriggerRecord = {
    element: HTMLElement
    part: PopupPart
    root: TriggerStore
    intent: HoverIntent
    click: ClickProps
    hover: HoverIntentTriggerOptions
    size: NavigationMenuSizeController
    stickIfOpen: boolean
    stickTimeout: Timeout
    pointerType: string
    handleCloseKey: boolean | undefined
    handleClose: ReturnType<typeof safePolygon> | null
    seen: { enabled: boolean; stickIfOpen: boolean; toggle: boolean } | undefined
    pendingSize: { width: number; height: number } | undefined
  }
  const triggers = new Map<Element, TriggerRecord>()

  const keyOf = (part: PopupPart) => part.props.key as unknown
  const isActive = (record: TriggerRecord) => isOpen() && Object.is(value(), keyOf(record.part))
  const hoverPopupElement = () => local.positioner ?? local.viewport
  const interactionsEnabled = (record: TriggerRecord) =>
    (local.positioner != null || value() == null) && !record.part.props.disabled
  const hoverEnabled = (record: TriggerRecord) =>
    (hoverPopupElement() != null || value() == null) && !record.part.props.disabled

  function scopeOf(record: TriggerRecord) {
    if (nested && local.positioner) return null
    if (renderer().listScope)
      for (let node: Element | null = record.element; node; node = node.parentElement)
        if (lists.has(node)) return node as HTMLElement
    return closest(record.element, 'ul') as HTMLElement | null
  }

  function bindTrigger(element: HTMLElement, part: PopupPart) {
    const record = {} as TriggerRecord
    const root = new TriggerStore(nested, (open, details) =>
      handleOpenChange(record, open, details),
    )
    const clickState = createClickState()
    Object.assign(record, {
      element,
      part,
      root,
      intent: getHoverIntent(root, flushSync),
      stickIfOpen: true,
      stickTimeout: new Timeout(),
      pointerType: '',
      handleCloseKey: undefined,
      handleClose: null,
    })
    // The press reads the trigger as the event found it, as upstream's handlers of the last render.
    record.click = createClick(
      () => ({
        enabled: record.seen?.enabled ?? interactionsEnabled(record),
        stickIfOpen: record.seen?.stickIfOpen ?? record.stickIfOpen,
        toggle: record.seen?.toggle ?? isActive(record),
        store: root as never,
      }),
      clickState,
    )
    const isHoverCloseActive = { current: false }
    record.hover = {
      delay: {
        get current() {
          return { close: options().closeDelay ?? 50 }
        },
      },
      restMs: {
        get current() {
          return store.state.mounted && local.positioner ? 0 : (options().delay ?? 50)
        },
      },
      handleClose: {
        get current() {
          return handleCloseOf(record)
        },
      },
      enabled: {
        get current() {
          return hoverEnabled(record)
        },
      },
      isHoverCloseActive,
      triggerElementRef: { current: element },
      mouseOnly: false,
      tree: tree(),
      shouldOpen: () => true,
      getHandleCloseContext: () => {
        const popupElement = hoverPopupElement()
        if (!nested || local.positioner || !popupElement) return null
        return getHandleCloseContext(element, popupElement, renderer().nodeId)
      },
    }
    record.size = new NavigationMenuSizeController(() => ({
      itemValue: keyOf(part),
      isActive: () => isActive(record),
      resetState: local.resetState,
      runOnceAnimationsFinish: (fn, signal) =>
        createAnimationsFinished({ getElement: () => local.popup, flush: flushSync }).run(
          fn,
          signal,
        ),
    }))
    triggers.set(element, record)

    const cleanups: (() => void)[] = []
    const add = (deps: () => unknown[], run: () => Cleanup) => cleanups.push(effects.add(deps, run))
    const active = () => isActive(record)

    add(
      () => [isOpen(), element, hoverPopupElement()],
      () => {
        handleCloseOf(record)
        root.update({
          open: isOpen(),
          anchorElement: element,
          positionerElement: hoverPopupElement(),
        })
      },
    )
    add(
      () => [active()],
      () => {
        if (!active()) record.size.deactivate()
      },
    )
    add(
      () => [isOpen()],
      () => {
        if (isOpen()) return
        record.stickTimeout.clear()
        record.size.close()
        record.pointerType = ''
        root.context.openEvent = undefined
        record.intent.reset()
        record.intent.cancelPendingOpen()
      },
    )
    add(
      () => [store.state.mounted],
      () => {
        if (!store.state.mounted) record.size.prevSize = { width: 0, height: 0 }
      },
    )
    add(
      () => [local.popup],
      () => (local.popup ? record.size.observePopupSize(local.popup) : undefined),
    )
    add(
      () => [isOpen(), active(), local.popup, local.positioner],
      () => {
        if (!isOpen() || !active() || !local.popup || !local.positioner) return undefined
        return record.size.connectWindowResize(local.popup, local.positioner)
      },
    )
    add(
      () => [
        local.currentContent,
        local.popup,
        local.positioner,
        active(),
        store.state.transitionStatus,
      ],
      () => {
        const observed = local.currentContent
        if (!observed || !local.popup || !local.positioner || !active()) return undefined
        return record.size.observeContentMutations(
          observed,
          local.popup,
          local.positioner,
          () => store.state.transitionStatus,
        )
      },
    )
    add(
      () => [
        local.currentContent,
        isOpen(),
        local.popup,
        local.positioner,
        store.state.transitionStatus,
      ],
      () => {
        if (active() && isOpen() && local.popup && local.positioner) {
          const pending = record.pendingSize
          record.pendingSize = undefined
          if (record.size.skipAutoSizeSync) {
            record.size.skipAutoSizeSync = false
            return
          }
          const { width, height } =
            pending ??
            (store.state.transitionStatus === 'starting'
              ? { width: 0, height: 0 }
              : getCssDimensions(local.popup))
          record.size.handleValueChange(local.popup, local.positioner, width, height)
        }
      },
    )
    add(
      () => [hoverEnabled(record)],
      () => {
        if (!hoverEnabled(record)) return undefined
        return connectHoverOpenChange(
          root.context.events as never,
          record.intent,
          isHoverCloseActive,
        )
      },
    )
    add(
      () => [active(), element],
      () => {
        if (!active()) return
        setActiveRoot(root)
        local.prevTrigger = element
      },
    )
    add(
      () => [isOpen()],
      () => () => record.intent.restoreOutsidePointerEvents(),
    )

    // The focus guards and the owner of the viewport after the active trigger.
    add(
      () => [active(), local.viewport],
      () => {
        if (!active()) return undefined
        const doc = element.ownerDocument
        const before = createGuard(doc, (event) => beforeOutside(record, at(event, before)))
        const owner = doc.createElement('span')
        if (local.viewport?.id) owner.setAttribute('aria-owns', local.viewport.id)
        owner.style.cssText = toStyle(ownerVisuallyHidden)
        const after = createGuard(doc, (event) => afterOutside(record, at(event, after)))
        element.after(before, owner, after)
        local.guards.beforeOutside = before
        local.guards.afterOutside = after
        return () => {
          before.remove()
          owner.remove()
          after.remove()
          if (local.guards.beforeOutside === before) local.guards.beforeOutside = null
          if (local.guards.afterOutside === after) local.guards.afterOutside = null
        }
      },
    )

    const unregister = registerItem(element)
    return () => {
      unregister()
      for (const cleanup of cleanups.splice(0).reverse()) cleanup()
      record.size.dispose()
      record.stickTimeout.clear()
      record.click.dispose()
      record.intent.cancelPendingOpen()
      record.intent.stopSafePolygon()
      if (local.activeRoot === root) setActiveRoot(undefined)
      if (triggers.get(element) === record) triggers.delete(element)
    }
  }

  function handleCloseOf(record: TriggerRecord) {
    const block = record.pointerType !== 'touch'
    if (record.handleCloseKey !== block || !record.handleClose) {
      record.handleCloseKey = block
      record.handleClose = safePolygon({
        blockPointerEvents: block,
        getScope: () => scopeOf(record),
      })
    }
    record.intent.handleCloseOptions = record.handleClose.__options
    return record.handleClose
  }

  function handleOpenChange(record: TriggerRecord, nextOpen: boolean, details: Props) {
    const isHover = details.reason === REASONS.triggerHover
    if (!interactionsEnabled(record)) return
    if (record.pointerType === 'touch' && isHover) return
    if (!nextOpen && !Object.is(value(), keyOf(record.part))) return
    const changeState = () => {
      if (isHover) {
        record.stickIfOpen = true
        record.stickTimeout.start(PATIENT_CLICK_THRESHOLD, () => {
          record.stickIfOpen = false
        })
      }
      if (nextOpen) {
        setValue(keyOf(record.part), details)
      } else {
        setValue(null, details)
        record.pointerType = ''
      }
    }
    if (isHover) flushSync(changeState)
    else changeState()
  }

  /**
   * `before` is what the activation reads of the root as it was before the event changed the value:
   * a key press sets the value first, and upstream reads these from its last render.
   */
  function handleActivation(
    record: TriggerRecord,
    event: Event,
    before?: { prevTrigger: Element | null | undefined; mounted: boolean },
  ) {
    flushSync(() => {
      const element = record.element
      const prevRect = (
        (before ? before.prevTrigger : local.prevTrigger) as Element | null | undefined
      )?.getBoundingClientRect()
      if ((before ? before.mounted : store.state.mounted) && prevRect) {
        const direction = getNavigationMenuActivationDirection(
          prevRect,
          element.getBoundingClientRect(),
          options().orientation ?? 'horizontal',
        )
        if (direction) {
          local.direction = direction
          writeMirror()
        }
      }
      if (event.type !== 'click' && value() != null) record.root.context.openEvent = undefined
      if (record.pointerType === 'touch' && event.type !== 'click') return
      if (value() != null && event.type !== 'keydown') {
        setValue(
          keyOf(record.part),
          createChangeEventDetails(
            event.type === 'mouseenter' ? REASONS.triggerHover : REASONS.triggerPress,
            event,
          ),
        )
      }
      const popupElement = hoverPopupElement()
      if (
        event.type === 'mouseenter' &&
        record.pointerType !== 'touch' &&
        (!nested || !local.positioner) &&
        popupElement
      ) {
        const apply = () => {
          const scopeElement = scopeOf(record) ?? element.ownerDocument.body
          record.intent.blockOutsidePointerEvents({
            scopeElement,
            triggerElement: element,
            positionerElement: popupElement,
          })
        }
        if (value() != null && !Object.is(value(), keyOf(record.part))) queueMicrotask(apply)
        else apply()
      }
    })
  }

  function handleOpenEvent(
    record: TriggerRecord,
    event: Event,
    before?: { prevTrigger: Element | null | undefined; mounted: boolean },
  ) {
    if (record.part.props.disabled) return
    const popup = local.popup
    const positionerElement = local.positioner
    if (!popup || !positionerElement) {
      handleActivation(record, event, before)
      return
    }
    const { width, height } = getCssDimensions(popup)
    const skip = shouldSkipNavigationMenuAutoSizeSync({
      value: value(),
      itemValue: keyOf(record.part),
      eventType: event.type,
      pointerType: record.pointerType,
    })
    const switching = value() != null && !Object.is(value(), keyOf(record.part))
    const target = contents.get(keyOf(record.part))
    const unrendered = !target?.element || (!target.mounted && !target.part?.props.keepMounted)
    // A content not rendered yet renders after the event: the size is taken once it has.
    const deferred = switching && unrendered
    if (deferred) record.pendingSize = { width, height }
    handleActivation(record, event, before)
    if (deferred) {
      if (Object.is(value(), keyOf(record.part))) return
      record.pendingSize = undefined
    }
    if (skip) record.size.skipAutoSizeSync = true
    record.size.handleValueChange(popup, positionerElement, width, height)
  }

  function beforeOutside(record: TriggerRecord, event: FocusEvent) {
    const reference = hoverPopupElement()
    if (reference && isOutsideEvent(event, reference)) {
      local.guards.beforeInside?.focus()
    } else {
      getPreviousTabbable(record.element)?.focus()
    }
  }

  function afterOutside(record: TriggerRecord, event: FocusEvent) {
    const reference = hoverPopupElement()
    if (reference && isOutsideEvent(event, reference)) {
      flushSync(() => {
        local.viewportInert = false
        writeMirror()
      })
      const target = local.guards.afterInside ?? record.element
      target.focus()
      return
    }
    let next = getNextTabbable(record.element)
    if (nested && !local.positioner && reference && next && contains(reference, next)) {
      next = getTabbableNearElement(local.guards.afterInside, 1)
    }
    next?.focus()
    if ((!nested || local.positioner) && !contains(local.root, next)) {
      setValue(null, createChangeEventDetails(REASONS.focusOut, event))
    }
  }

  /** A trigger's native event, after the author's handler (rule 9). */
  function triggerEvent(type: string, event: Event, element: Element) {
    const record = triggers.get(element)
    if (!record) return
    const outer = record.seen
    const seen = {
      enabled: interactionsEnabled(record),
      stickIfOpen: record.stickIfOpen,
      toggle: isActive(record),
    }
    record.seen = seen
    try {
      dispatchTrigger(record, seen, type, event, element)
    } finally {
      record.seen = outer
    }
  }

  function dispatchTrigger(
    record: TriggerRecord,
    seen: NonNullable<TriggerRecord['seen']>,
    type: string,
    event: Event,
    element: Element,
  ) {
    const props = record.part.props
    switch (type) {
      case 'click':
        handleOpenEvent(record, event)
        dismissReference.onClick(event)
        if (seen.enabled) record.click.onClick(event)
        break
      case 'mouseenter':
        handleOpenEvent(record, event)
        if (hoverEnabled(record))
          record.intent.onTriggerMouseEnter(event as MouseEvent, record.hover)
        break
      case 'mouseleave':
        if (value() == null) record.intent.restoreOutsidePointerEvents()
        if (hoverEnabled(record))
          record.intent.onTriggerMouseLeave(event as MouseEvent, record.hover)
        break
      case 'mousemove':
        if (hoverEnabled(record)) {
          record.intent.onTriggerMouseMove(at(event, element), {
            restMs: record.hover.restMs,
            mouseOnly: false,
            shouldOpen: () => true,
          })
        }
        break
      case 'pointerenter':
        record.pointerType = (event as PointerEvent).pointerType
        if (hoverEnabled(record)) record.intent.pointerType = record.pointerType
        break
      case 'pointerdown':
        record.pointerType = (event as PointerEvent).pointerType
        record.intent.restoreOutsidePointerEvents()
        dismissReference.onPointerDown(event)
        if (hoverEnabled(record)) record.intent.pointerType = record.pointerType
        if (seen.enabled) record.click.onPointerDown(event)
        break
      case 'mousedown':
        if (seen.enabled) record.click.onMouseDown(event)
        break
      case 'focus':
        groupOf(element)?.onItemFocus(element, event as never)
        if (isActive(record) && local.viewportInert) {
          local.viewportInert = false
          writeMirror()
        }
        break
      case 'blur': {
        const focus = event as FocusEvent
        if (
          local.positioner &&
          local.popup &&
          isOutsideMenuEvent(
            { currentTarget: element as HTMLElement, relatedTarget: focus.relatedTarget as never },
            {
              popupElement: local.popup,
              rootElement: local.root,
              tree: tree(),
              nodeId: renderer().nodeId,
            },
          )
        ) {
          setValue(null, createChangeEventDetails(REASONS.focusOut, event))
        }
        break
      }
      case 'keydown': {
        const keyEvent = event as KeyboardEvent
        if (composingKey(keyEvent)) return
        if (!nested && !props.disabled) {
          const verticalOpenKey = renderer().rtl ? 'ArrowLeft' : 'ArrowRight'
          const orientation = options().orientation ?? 'horizontal'
          const key = keyEvent.key
          if (
            (orientation === 'horizontal' && key === 'ArrowDown') ||
            (orientation === 'vertical' && key === verticalOpenKey)
          ) {
            const before = { prevTrigger: local.prevTrigger, mounted: Boolean(store.state.mounted) }
            setValue(keyOf(record.part), createChangeEventDetails(REASONS.listNavigation, event))
            handleOpenEvent(record, event, before)
            stopEvent(event)
          }
        }
        dismissReference.onKeyDown(event)
        if (seen.enabled) record.click.onKeyDown()
        break
      }
      default:
    }
  }

  // List: the composite of the top-level items, the dismissal and the hover popup.
  function bindList(element: HTMLElement) {
    listBound += 1
    lists.add(element)
    let detach: (() => void) | undefined
    if (!nested) {
      const roving = createRovingFocus(() => ({
        orientation: options().orientation ?? 'horizontal',
        loopFocus: false,
        direction: renderer().rtl ? 'rtl' : 'ltr',
      }))
      groups.set(element, roving)
      const stop = roving.attachRoot(element)
      detach = () => {
        stop()
        groups.delete(element)
        roving.dispose()
      }
    }
    effects.flush()
    return () => {
      detach?.()
      lists.delete(element)
      listBound -= 1
      effects.flush()
    }
  }

  function listEvent(type: string, event: Event, element: Element) {
    if (type === 'keydown' && composingKey(event as KeyboardEvent)) return
    for (const name of ['onKeyDown', 'onPointerDown', 'onMouseDown'] as const) {
      if (`on${type}`.toLowerCase() === name.toLowerCase()) dismissFloating[name](event)
    }
    if (nested) return
    const group = groups.get(element)
    if (type === 'keydown') {
      const key = (event as KeyboardEvent).key
      const orientation = options().orientation ?? 'horizontal'
      group?.onKeyDown(event as never)
      if (
        (orientation === 'horizontal' && (key === 'ArrowLeft' || key === 'ArrowRight')) ||
        (orientation === 'vertical' && (key === 'ArrowUp' || key === 'ArrowDown'))
      ) {
        event.stopPropagation()
      }
    } else if (type === 'focusin') group?.onFocus(event as never)
    else if (type === 'focusout') group?.onBlur(event as never)
    else if (type === 'pointerdown') group?.onPointerDown(event as never)
  }

  function listCapture(type: string, event: Event) {
    const key = `on${type}Capture`
    for (const name of Object.keys(dismissFloating)) {
      if (name.toLowerCase() === key.toLowerCase()) dismissFloating[name](event)
    }
  }

  // Content: its element for the size observer and its exit, and the composite of its items.
  function bindContent(element: HTMLElement, part: PopupPart) {
    const key = part.props.key
    const record = contentRecord(key)
    record.element = element
    record.part = part
    const roving = createRovingFocus(() => ({
      orientation: 'both',
      loopFocus: true,
      direction: renderer().rtl ? 'rtl' : 'ltr',
    }))
    groups.set(element, roving)
    const stopRoot = roving.attachRoot(element)
    const stop = effects.add(
      () => [isOpen() && Object.is(value(), key) && store.state.mounted],
      () => {
        if (isOpen() && Object.is(value(), key) && store.state.mounted && !element.hidden) {
          kernel.instance.settle()
          notifyViewport()
          local.currentContent = element
          effects.flush()
        }
      },
    )
    return () => {
      stop()
      stopRoot()
      groups.delete(element)
      roving.dispose()
      if (record.element === element) {
        record.element = null
        record.part = null
        if (!record.mounted) record.status = undefined
      }
      if (local.currentContent === element) local.currentContent = null
    }
  }

  function contentEvent(type: string, event: Event, element: Element, key: unknown) {
    const record = contents.get(key)
    if (record && type === 'focusin') {
      const target = getTarget(event) as Element | null
      if (!target?.hasAttribute('data-base-ui-focus-guard') && !record.focused) {
        record.focused = true
        writeMirror()
      }
    } else if (record && type === 'focusout') {
      if (record.focused && !contains(element, (event as FocusEvent).relatedTarget as Element)) {
        record.focused = false
        writeMirror()
      }
    }
    const group = groups.get(element)
    if (type === 'keydown') {
      if (!composingKey(event as KeyboardEvent) && !isNativeInputArrow(event as KeyboardEvent))
        group?.onKeyDown(event as never)
    } else if (type === 'focusin') group?.onFocus(event as never)
    else if (type === 'focusout') group?.onBlur(event as never)
    else if (type === 'pointerdown') group?.onPointerDown(event as never)
  }

  // Link.
  function bindLink(element: HTMLElement) {
    return registerItem(element)
  }

  function linkEvent(type: string, event: Event, element: Element, props: Props) {
    if (type === 'click') {
      if (props.closeOnClick) setValue(null, createChangeEventDetails(REASONS.linkPress, event))
      return
    }
    if (type === 'focus') {
      groupOf(element)?.onItemFocus(element, event as never)
      return
    }
    if (type === 'blur') {
      const focus = event as FocusEvent
      if (
        local.positioner &&
        local.popup &&
        isOutsideMenuEvent(
          { currentTarget: element as HTMLElement, relatedTarget: focus.relatedTarget as never },
          {
            popupElement: local.popup,
            rootElement: local.root,
            tree: tree(),
            nodeId: renderer().nodeId,
          },
        )
      ) {
        setValue(null, createChangeEventDetails(REASONS.focusOut, event))
      }
    }
  }

  // Positioner.
  function bindPositioner(element: HTMLElement, part: PopupPart) {
    local.positioner = element
    local.hasPositioner = true
    writeMirror()
    const release = positioner.bindPositioner(element, part, {
      deferSync: true,
      defaults: {
        side: 'bottom',
        align: 'center',
        collisionAvoidance: nested ? POPUP_COLLISION_AVOIDANCE : DROPDOWN_COLLISION_AVOIDANCE,
        shift: { rootBoundary: 'layoutViewport' },
      } as never,
      extend(addEffect) {
        addEffect(
          () => [],
          () => {
            const onFocus = (event: FocusEvent) => {
              if (isOutsideEvent(event)) {
                const manage = event.type === 'focusin' ? enableFocusInside : disableFocusInside
                manage(element)
              }
            }
            element.addEventListener('focusin', onFocus, true)
            element.addEventListener('focusout', onFocus, true)
            return () => {
              element.removeEventListener('focusin', onFocus, true)
              element.removeEventListener('focusout', onFocus, true)
            }
          },
        )
        addEffect(
          () => [isOpen()],
          () => {
            if (!isOpen()) return undefined
            if (needsInitialInstantReset) {
              initialInstant.start(0, () => {
                needsInitialInstantReset = false
                if (!resizeTimeout.isStarted()) setInstant(false)
              })
            }
            const onResize = () => {
              flushSync(() => setInstant(true))
              resizeTimeout.start(100, () => setInstant(false))
            }
            const win = ownerWindow(element)
            win.addEventListener('resize', onResize)
            return () => win.removeEventListener('resize', onResize)
          },
        )
      },
    })
    effects.flush()
    return () => {
      release()
      if (local.positioner === element) {
        local.positioner = null
        local.hasPositioner = false
      }
      writeMirror()
      effects.flush()
    }
  }

  function bindPopup(element: HTMLElement) {
    local.popup = element
    const release = base.bindPopupElement(element)
    effects.flush()
    return () => {
      release()
      if (local.popup === element) local.popup = null
      if (local.viewportTarget && !local.popup)
        store.set('popupElement' as never, local.viewportTarget as never)
      effects.flush()
    }
  }

  // Viewport: its guards, its inert state, and the element the contents move into.
  function bindViewport(element: HTMLElement) {
    local.viewport = element
    viewportSeen = true
    const cleanups: (() => void)[] = []
    cleanups.push(
      effects.add(
        () => [
          local.activeRoot != null || local.hasPositioner,
          local.hasPositioner,
          local.viewportTarget,
        ],
        () => {
          if (!local.activeRoot && !local.hasPositioner) return undefined
          const doc = element.ownerDocument
          const beforeInside = createGuard(doc, (event) => {
            const reference = hoverPopupElement()
            if (reference && isOutsideEvent(event, reference)) getNextTabbable(reference)?.focus()
            else local.guards.beforeOutside?.focus()
          })
          const afterInside = createGuard(doc, (event) => {
            const reference = hoverPopupElement()
            if (reference && isOutsideEvent(event, reference))
              getPreviousTabbable(reference)?.focus()
            else local.guards.afterOutside?.focus()
          })
          if (local.hasPositioner) {
            element.before(beforeInside)
            element.after(afterInside)
          } else {
            element.prepend(beforeInside)
            element.append(afterInside)
          }
          local.guards.beforeInside = beforeInside
          local.guards.afterInside = afterInside
          return () => {
            beforeInside.remove()
            afterInside.remove()
            if (local.guards.beforeInside === beforeInside) local.guards.beforeInside = null
            if (local.guards.afterInside === afterInside) local.guards.afterInside = null
          }
        },
      ),
    )
    notifyViewport()
    effects.flush()
    return () => {
      for (const cleanup of cleanups.splice(0).reverse()) cleanup()
      if (local.viewport === element) local.viewport = null
      notifyViewport()
      effects.flush()
    }
  }

  function viewportEvent(type: string, event: Event, element: Element) {
    if (type !== 'focusout') return
    const relatedTarget = (event as FocusEvent).relatedTarget as Element | null
    const anchor = local.activeRoot?.state.anchorElement ?? null
    if (relatedTarget && !contains(element, relatedTarget) && relatedTarget !== anchor) {
      local.viewportInert = true
      writeMirror()
    }
  }

  let viewportSeen = false
  function setViewportTarget(element: HTMLElement | null) {
    if (local.viewportTarget === element) return
    local.viewportTarget = element
    if (element) viewportSeen = true
    if (!local.popup) store.set('popupElement' as never, element as never)
    notifyViewport()
    effects.flush()
  }

  function bindRoot(element: HTMLElement) {
    local.root = element
    return () => {
      if (local.root === element) local.root = null
    }
  }

  const api = {
    ...base.api,
    committed() {
      base.api.committed()
      if (closeRendered()) release()
    },
    nested,
    reactTreeProps,
    setValue,
    bindRoot,
    bindTrigger: keep(bindTrigger),
    triggerEvent,
    bindList: keep(bindList),
    listEvent,
    listCapture,
    bindContent: keep(bindContent),
    contentEvent,
    bindLink: keep(bindLink),
    linkEvent,
    bindPortal: keep((element: HTMLElement, part: PopupPart) =>
      bindPortalElement(base, element, part),
    ),
    bindPositioner: keep(bindPositioner),
    bindPopup: keep(bindPopup),
    bindArrow: keep(positioner.bindArrow),
    bindViewport: keep(bindViewport),
    viewportEvent,
    setViewportTarget,
    /** Where a content moves: the viewport's inner element, or the viewport. */
    viewportTarget: () => local.viewportTarget ?? local.viewport,
    /** Shows the state so far, as a synchronous render does: `settle` notifies the parts, then the contents move. */
    syncContents(settle: () => void) {
      effects.flush()
      settle()
      notifyViewport()
    },
    /** Whether a content is rendered now, as the mirror will say after the next flush. */
    contentRendered: (key: unknown) => Boolean(contents.get(key)?.mounted),
    /** Whether a viewport was ever bound: a kept content no longer renders in place after. */
    viewportSeen: () => viewportSeen,
    subscribeViewport(listener: () => void) {
      viewportListeners.add(listener)
      return () => {
        viewportListeners.delete(listener)
      }
    },
    destroy() {
      base.destroy()
      dismiss.dispose()
      childClosedTimeout.clear()
      holdFrame.cancel()
      initialInstant.clear()
      resizeTimeout.clear()
      for (const record of contents.values()) {
        record.frame.cancel()
        record.abort?.abort()
      }
    },
  }
  base.mirror()
  return api
}

export type NavigationMenuRuntime = ReturnType<typeof createNavigationMenuRuntime>

const NOOP: NavigationMenuRenderer = { flushSync: (fn) => fn() }
