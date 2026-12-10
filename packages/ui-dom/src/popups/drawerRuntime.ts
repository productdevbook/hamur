import {
  createChangeEventDetails,
  getDisplacement,
  getSnapPointSwipeMovement,
  OPPOSITE_SWIPE_DIRECTION,
  REASONS,
  resolveActiveSnapPoint,
  resolveRootActiveSnapPoint,
  resolveSnapPoints,
  styleToString,
} from '@hamur/ui-core'
import type {
  AnyInstance,
  DrawerSnapPoint,
  DrawerSwipeDirection,
  ResolvedDrawerSnapPoint,
} from '@hamur/ui-core'
import { getComputedStyle } from '@floating-ui/utils/dom'
import { clamp } from '@hamur/ui-utils/clamp'
import { NOOP } from '@hamur/ui-utils/empty'
import { error } from '@hamur/ui-utils/error'
import { ownerDocument, ownerWindow } from '@hamur/ui-utils/owner'
import { platform } from '@hamur/ui-utils/platform'
import { DrawerViewportController } from '../drawer-viewport'
import { DrawerVirtualKeyboardController } from '../drawer-virtual-keyboard'
import { SwipeDismissController } from '../swipe-dismiss'
import type { SwipeDismissInput, SwipeDismissNativeEvent } from '../swipe-dismiss'
import { getElementTransform } from '../tabs'
import { createDialogRuntime } from './dialogRuntime'
import type { DialogRenderer, DialogStore } from './dialogRuntime'
import { isVirtualClick } from './event'
import { topLayerGroup } from './popup-features'
import { createEffects } from './popupRuntime'
import { drawerRuntimePreset } from './popupRuntimePresets'
import type { Cleanup, PopupKernel, PopupPart } from './popupRuntime'
import { passiveTriggers, TriggerRegistration } from './triggerRegistration'

type Props = Record<string, any>
type Listener = () => void

const SWIPE_MOVEMENT_X = '--drawer-swipe-movement-x'
const SWIPE_MOVEMENT_Y = '--drawer-swipe-movement-y'
const SNAP_POINT_OFFSET = '--drawer-snap-point-offset'
const SWIPE_PROGRESS = '--drawer-swipe-progress'
const SWIPE_STRENGTH = '--drawer-swipe-strength'
const DRAWER_HEIGHT = '--drawer-height'
const SWIPING = 'data-swiping'
const SWIPE_OPEN_RATIO = 0.5
const MIN_SWIPE_START_DISTANCE = 1
const SWIPE_OPEN_VELOCITY = 0.1
const FALLBACK_SWIPE_OPEN_THRESHOLD = 40

/** A value that changes without rendering, read through `getSnapshot` and `subscribe`. */
class Snapshot<T> {
  private listeners = new Set<Listener>()
  constructor(protected value: T) {}
  getSnapshot = () => this.value
  subscribe = (listener: Listener) => {
    this.listeners.add(listener)
    return () => {
      this.listeners.delete(listener)
    }
  }
  protected write(value: T) {
    this.value = value
    for (const listener of Array.from(this.listeners)) listener()
  }
}

const finite = (value: number | undefined, fallback: number) =>
  value === undefined ? fallback : Number.isFinite(value) ? value : 0

/** A nested drawer's swipe progress, which its parent's popup follows without rendering. */
export class NestedSwipeProgressStore extends Snapshot<number> {
  constructor() {
    super(0)
  }
  set = (progress: number) => {
    const next = Number.isFinite(progress) ? progress : 0
    if (next !== this.value) this.write(next)
  }
}

export interface DrawerVisualState {
  swipeProgress: number
  frontmostHeight: number
}

/** The swipe progress and frontmost height `Drawer.Indent` follows (the provider's). */
export class DrawerVisualStateStore extends Snapshot<DrawerVisualState> {
  constructor() {
    super({ swipeProgress: 0, frontmostHeight: 0 })
  }
  set = (patch: Partial<DrawerVisualState>) => {
    const swipeProgress = finite(patch.swipeProgress, this.value.swipeProgress)
    const frontmostHeight = finite(patch.frontmostHeight, this.value.frontmostHeight)
    if (
      swipeProgress !== this.value.swipeProgress ||
      frontmostHeight !== this.value.frontmostHeight
    ) {
      this.write({ swipeProgress, frontmostHeight })
    }
  }
}

/** What `Drawer.Provider` gives the drawers within it and the indent parts. */
export interface DrawerProviderApi {
  setDrawerOpen(drawer: object, open: boolean): void
  removeDrawer(drawer: object): void
  readonly visualStateStore: DrawerVisualStateStore
}

/**
 * `Drawer.Provider`'s runtime: the open drawers within it, its `active` state and the visual
 * state the indent follows.
 */
export function createDrawerProviderRuntime(context: { set(key: string, value: unknown): void }) {
  const open = new Set<object>()
  const api: DrawerProviderApi & { destroy(): void } = {
    setDrawerOpen(drawer, isOpen) {
      if (open.has(drawer) === isOpen) return
      if (isOpen) open.add(drawer)
      else open.delete(drawer)
      context.set('active', open.size > 0)
    },
    removeDrawer: (drawer) => api.setDrawerOpen(drawer, false),
    visualStateStore: new DrawerVisualStateStore(),
    destroy() {},
  }
  return api
}

/**
 * What a Drawer root shares with its parts and the drawers nested in it (upstream's
 * `DrawerRootContext`), one object per instance: a nested drawer reports through the
 * `notifyParent*` members, which are its parent's `onNested*`.
 */
export interface DrawerContext {
  readonly swipeAreaActiveRef: { current: boolean }
  readonly nestedSwipeProgressStore: NestedSwipeProgressStore
  readonly swipeDirection: DrawerSwipeDirection
  readonly snapToSequentialPoints: boolean
  readonly snapPoints: DrawerSnapPoint[] | undefined
  readonly activeSnapPoint: DrawerSnapPoint | null
  readonly frontmostHeight: number
  readonly popupHeight: number
  readonly hasNestedDrawer: boolean
  readonly nestedSwiping: boolean
  setActiveSnapPoint(snapPoint: DrawerSnapPoint | null, details?: any): void
  onPopupHeightChange(height: number): void
  onNestedFrontmostHeightChange(height: number): void
  onNestedDrawerPresenceChange(present: boolean): void
  onNestedSwipingChange(swiping: boolean): void
  onNestedSwipeProgressChange(progress: number): void
  notifyParentFrontmostHeight?: ((height: number) => void) | undefined
  notifyParentSwipingChange?: ((swiping: boolean) => void) | undefined
  notifyParentSwipeProgressChange?: ((progress: number) => void) | undefined
  notifyParentHasNestedDrawer?: ((present: boolean) => void) | undefined
}

const isDrawer = (instance: AnyInstance) => instance.primitive.name === 'drawer'

/** The nearest enclosing Drawer root: a Dialog between them does not end the stack. */
export function parentDrawer(instance: AnyInstance): AnyInstance | null {
  let parent = (instance.options.renderer as DialogRenderer | undefined)?.parent as
    | AnyInstance
    | null
    | undefined
  while (parent && !isDrawer(parent)) {
    parent = (parent.options.renderer as DialogRenderer | undefined)?.parent as AnyInstance | null
  }
  return parent ?? null
}

/** The Drawer root a part of the dialog family within `instance` belongs to, if any. */
export const nearestDrawer = (instance: AnyInstance | null | undefined) =>
  instance ? (isDrawer(instance) ? instance : parentDrawer(instance)) : null

const contexts = new WeakMap<AnyInstance, DrawerContext>()
const runtimeOf = (instance: AnyInstance) => instance.api as unknown as DrawerRuntime

/** The root's context, made once per instance; the actions wake it. */
export function drawerContext(instance: AnyInstance): DrawerContext {
  let context = contexts.get(instance)
  if (context) return context
  const state = () => instance.state as Props
  const options = () => instance.options as Props
  const parent = parentDrawer(instance)
  const parentContext = parent ? drawerContext(parent) : undefined
  context = {
    swipeAreaActiveRef: { current: false },
    nestedSwipeProgressStore: new NestedSwipeProgressStore(),
    get swipeDirection() {
      return options().swipeDirection
    },
    get snapToSequentialPoints() {
      return options().snapToSequentialPoints
    },
    get snapPoints() {
      return options().snapPoints
    },
    get activeSnapPoint() {
      return state().snapPoint
    },
    get frontmostHeight() {
      return state().frontmostHeight
    },
    get popupHeight() {
      return state().popupHeight
    },
    get hasNestedDrawer() {
      return state().hasNestedDrawer
    },
    get nestedSwiping() {
      return state().nestedSwiping
    },
    setActiveSnapPoint: (snapPoint, details) =>
      runtimeOf(instance).setActiveSnapPoint(snapPoint, details),
    onPopupHeightChange: (height) => runtimeOf(instance).onPopupHeightChange(height),
    onNestedFrontmostHeightChange: (height) =>
      runtimeOf(instance).onNestedFrontmostHeightChange(height),
    onNestedDrawerPresenceChange: (present) =>
      runtimeOf(instance).update({ hasNestedDrawer: present }),
    onNestedSwipingChange: (swiping) => {
      runtimeOf(instance).update({ nestedSwiping: swiping })
      contexts.get(instance)!.notifyParentSwipingChange?.(swiping)
    },
    onNestedSwipeProgressChange: (progress) => {
      contexts.get(instance)!.nestedSwipeProgressStore.set(progress)
      contexts.get(instance)!.notifyParentSwipeProgressChange?.(progress)
    },
    notifyParentFrontmostHeight: parentContext?.onNestedFrontmostHeightChange,
    notifyParentSwipingChange: parentContext?.onNestedSwipingChange,
    notifyParentSwipeProgressChange: parentContext?.onNestedSwipeProgressChange,
    notifyParentHasNestedDrawer: parentContext?.onNestedDrawerPresenceChange,
  }
  contexts.set(instance, context)
  return context
}

/** The virtual keyboard handling `Drawer.VirtualKeyboardProvider` turns on, one per instance. */
export interface DrawerVirtualKeyboard {
  connect(): () => void
  onTouchStart(event: TouchEvent): void
  onTouchMove(event: TouchEvent): void
  onTouchEnd(event: TouchEvent): void
  onTouchCancel(): void
}

const keyboards = new WeakMap<AnyInstance, DrawerVirtualKeyboard & { users: number }>()

/** The instance's virtual keyboard: its controller is the viewport's while a provider is connected. */
export function drawerVirtualKeyboard(instance: AnyInstance): DrawerVirtualKeyboard {
  let keyboard = keyboards.get(instance)
  if (keyboard) return keyboard
  const controller = () =>
    instance.awake
      ? (runtimeOf(instance).keyboard() as DrawerVirtualKeyboardController | null)
      : null
  const made: DrawerVirtualKeyboard & { users: number } = {
    users: 0,
    connect() {
      made.users += 1
      if (instance.awake) runtimeOf(instance).flush()
      return () => {
        made.users -= 1
        if (instance.awake && !instance.destroyed) runtimeOf(instance).flush()
      }
    },
    onTouchStart: (event) => controller()?.onTouchStart(event),
    onTouchMove: (event) => controller()?.onTouchMove(event),
    onTouchEnd: (event) => controller()?.onTouchEnd(event),
    onTouchCancel: () => controller()?.onTouchCancel(),
  }
  keyboards.set(instance, made)
  return made
}

const keyboardConnected = (instance: AnyInstance) => (keyboards.get(instance)?.users ?? 0) > 0

let swipeVarsRegistered = false
// Not inherited: the drag writes these at a high rate on deep subtrees.
function registerSwipeVars(win: Window & typeof globalThis) {
  if (swipeVarsRegistered) return
  swipeVarsRegistered = true
  const css = win.CSS as
    | (typeof CSS & { registerProperty?: (definition: object) => void })
    | undefined
  if (!css?.registerProperty) return
  const register = (name: string, syntax: string, initialValue: string) => {
    try {
      css.registerProperty!({ name, syntax, inherits: false, initialValue })
    } catch {
      // Already registered.
    }
  }
  for (const name of [SWIPE_MOVEMENT_X, SWIPE_MOVEMENT_Y, SNAP_POINT_OFFSET]) {
    register(name, '<length>', '0px')
  }
  register(SWIPE_PROGRESS, '<number>', '0')
  register(SWIPE_STRENGTH, '<number>', '1')
}

/** The store keys a drawer adds to the dialog's. */
export interface DrawerStoreState {
  activeSnapPoint: DrawerSnapPoint | null
  popupHeight: number
  frontmostHeight: number
  hasNestedDrawer: boolean
  nestedSwiping: boolean
  viewportHeight: number
  rootFontSize: number
  swiping: boolean
  dragDismissed: boolean
  swipeStrength: number | null
  swipeVersion: number
}

const defaultSnapPointOf = (options: Props) =>
  options.defaultSnapPoint !== undefined
    ? (options.defaultSnapPoint as DrawerSnapPoint | null)
    : ((options.snapPoints as DrawerSnapPoint[] | undefined)?.[0] ?? null)

const input = (event: Event, element: Element): SwipeDismissInput => ({
  event: event as SwipeDismissNativeEvent,
  currentTarget: element as HTMLElement,
  timeStamp: event.timeStamp,
})

/** The root's active snap point, before the runtime: what an asleep root renders. */
export const rootSnapPoint = (options: Props, uncontrolled: DrawerSnapPoint | null) =>
  resolveRootActiveSnapPoint({
    activeSnapPoint: options.snapPoint !== undefined ? options.snapPoint : uncontrolled,
    isControlled: options.snapPoint !== undefined,
    snapPoints: options.snapPoints,
    defaultSnapPoint: defaultSnapPointOf(options),
  })

/**
 * Drawer on the popup layer (01 · Popup layer, BN-482): Dialog's `drawer` mode with what a drawer
 * adds: the snap points, the heights the nested drawers report, the viewport's swipe and virtual
 * keyboard controllers (bound with the viewport), the popup's measurement and styles, the swipe
 * areas, the provider's registry and Android's close watcher.
 */
export function createDrawerRuntime(kernel: PopupKernel) {
  const instance = kernel.instance
  const context = drawerContext(instance)
  const options = () => kernel.options
  let isNestedDrawerOpen = false
  let viewport: DrawerViewportController | null = null
  let keyboard: DrawerVirtualKeyboardController | null = null
  const areas = new Set<() => void>()

  let dialogStore!: DialogStore
  const extra = () => dialogStore.state as unknown as DrawerStoreState & Props
  const update = (changes: Partial<DrawerStoreState>) => dialogStore.update(changes as never)
  const snapPoint = () => rootSnapPoint(options(), extra().activeSnapPoint)

  function setActiveSnapPoint(next: DrawerSnapPoint | null, details?: any) {
    const init = details
      ? { reason: details.reason, event: details.event, trigger: details.trigger, shared: details }
      : { reason: REASONS.none }
    if (kernel.change('snapPoint', next, init)) update({ activeSnapPoint: next })
  }

  let measured: { key: unknown[]; points: ResolvedDrawerSnapPoint[]; offset: number | null } = {
    key: [],
    points: [],
    offset: null,
  }
  const snapPointsMeasured = () => {
    const s = extra()
    const key = [options().snapPoints, s.viewportHeight, s.popupHeight, s.rootFontSize, snapPoint()]
    if (key.every((value, index) => Object.is(value, measured.key[index]))) return measured
    const points = resolveSnapPoints(
      key[0] as never,
      s.viewportHeight,
      s.popupHeight,
      s.rootFontSize,
    )
    const active = resolveActiveSnapPoint(
      snapPoint(),
      points,
      s.viewportHeight,
      s.popupHeight,
      s.rootFontSize,
    )
    measured = { key, points, offset: active?.offset ?? null }
    return measured
  }

  function popupStyle() {
    const s = extra()
    const direction = options().swipeDirection as DrawerSwipeDirection
    const snapPoints = options().snapPoints as DrawerSnapPoint[] | undefined
    const offset = snapPointsMeasured().offset
    const snapping = Boolean(snapPoints?.length) && (direction === 'down' || direction === 'up')
    let drag: Props = viewport ? { ...viewport.getDragStyles() } : {}
    if (snapping && direction === 'down') {
      const movement = Number.parseFloat(String(drag[SWIPE_MOVEMENT_Y]))
      drag = { ...drag, transform: undefined }
      if (s.swiping && Number.isFinite(movement)) {
        drag[SWIPE_MOVEMENT_Y] = `${getSnapPointSwipeMovement(offset ?? 0, movement)}px`
      }
    }
    const pinned = s.hasNestedDrawer || s.transitionStatus === 'ending'
    const strength = s.swipeStrength
    let snapOffset = '0px'
    if (snapping && offset !== null) snapOffset = `${direction === 'up' ? -offset : offset}px`
    return styleToString({
      ...drag,
      [SWIPE_PROGRESS]: '0',
      '--nested-drawers': s.nestedOpenDrawerCount,
      [DRAWER_HEIGHT]: s.popupHeight && pinned ? `${s.popupHeight}px` : undefined,
      [SNAP_POINT_OFFSET]: snapOffset,
      '--drawer-frontmost-height': s.frontmostHeight ? `${s.frontmostHeight}px` : undefined,
      [SWIPE_STRENGTH]:
        typeof strength === 'number' && Number.isFinite(strength) && strength > 0
          ? `${strength}`
          : '1',
    })
  }

  const dialog = createDialogRuntime(kernel, 'drawer', {
    preset: drawerRuntimePreset,
    state: {
      activeSnapPoint: defaultSnapPointOf(options()),
      popupHeight: 0,
      frontmostHeight: 0,
      hasNestedDrawer: false,
      nestedSwiping: false,
      viewportHeight: 0,
      rootFontSize: 16,
      swiping: false,
      dragDismissed: false,
      swipeStrength: null,
      swipeVersion: 0,
    } satisfies DrawerStoreState,
    hooks: {
      prepareOpenChange(open, details) {
        const snapPoints = options().snapPoints as DrawerSnapPoint[] | undefined
        if (!open && snapPoints && snapPoints.length > 0) {
          setActiveSnapPoint(
            defaultSnapPointOf(options()),
            createChangeEventDetails(details.reason, details.event, details.trigger),
          )
        }
        return {}
      },
    },
    initialFocus: () => dialog.store.context.popupRef,
    topLayer: topLayerGroup,
    mirror: (mirrored) => {
      dialogStore = mirrored
      const s = extra()
      const { points, offset } = snapPointsMeasured()
      kernel.set('snapPoint', snapPoint())
      kernel.set('resolvedSnapPoints', points)
      kernel.set('snapPointOffset', offset)
      kernel.set('popupHeight', s.popupHeight)
      kernel.set('frontmostHeight', s.frontmostHeight)
      kernel.set('hasNestedDrawer', s.hasNestedDrawer)
      kernel.set('nestedSwiping', s.nestedSwiping)
      kernel.set('swiping', s.swiping)
      kernel.set('popupStyle', popupStyle())
    },
  })
  const { base, store, bindings } = dialog
  const { effects, keep } = base
  const flush = () => {
    base.mirror()
    effects.flush()
  }
  // The options the store does not hold: the snap points and the swipe direction.
  const stopOptions = instance.watch((tracker) => {
    const o = instance.view(tracker).options as Props
    void [o.snapPoint, o.snapPoints, o.defaultSnapPoint, o.swipeDirection]
    flush()
  })

  // What upstream reports to the parent drawer from a layout effect: a change a render writes is
  // reported on the root's commit (`commit`), any other at once.
  const reports = createEffects()
  const rendering = () =>
    Boolean((options().renderer as { rendering?: () => boolean } | undefined)?.rendering?.())
  const stopReports = store.subscribe(() => {
    if (!rendering()) reports.flush()
  })

  const open = () => store.select('open') as boolean
  const nestedDrawerOpen = () => store.state.nestedOpenDrawerCount > 0

  function onPopupHeightChange(height: number) {
    update({ popupHeight: height })
    if (!isNestedDrawerOpen && height > 0) update({ frontmostHeight: height })
  }

  function onNestedFrontmostHeightChange(height: number) {
    if (height > 0) {
      isNestedDrawerOpen = true
      update({ frontmostHeight: height })
      return
    }
    isNestedDrawerOpen = false
    if (extra().popupHeight > 0) update({ frontmostHeight: extra().popupHeight })
  }

  const hydrated = () => Boolean((instance.state as Props).hydrated)
  const provider = () => options().provider as AnyInstance | null | undefined
  const providerApi = () => {
    const owner = provider()
    return owner ? (owner.api as unknown as DrawerProviderApi) : undefined
  }
  // The provider's registry, from the commit that mounts the root (StrictMode's discarded render
  // never reports).
  let hydratedSeen = hydrated()
  const stopHydrated = instance.watch((tracker) => {
    const next = Boolean((instance.view(tracker).state as Props).hydrated)
    if (next !== hydratedSeen) {
      hydratedSeen = next
      effects.flush()
    }
  })
  // Off from the destroy that ends the commit to a StrictMode return.
  let live = true
  const setLive = (next: boolean) => {
    live = next
    effects.flush()
  }
  effects.add(
    () => [hydratedSeen && live, providerApi()],
    () => {
      const api = providerApi()
      if (!hydratedSeen || !live || !api) return undefined
      return () => api.removeDrawer(store)
    },
  )
  effects.add(
    () => [hydratedSeen && live, providerApi(), open()],
    () => {
      if (hydratedSeen && live) providerApi()?.setDrawerOpen(store, open())
    },
  )

  // Android's back gesture closes the topmost open drawer (Chromium's `CloseWatcher`).
  effects.add(
    () => [open() && live, store.state.nestedOpenDialogCount === 0, store.state.popupElement],
    () => {
      const popup = store.state.popupElement
      if (
        !open() ||
        !live ||
        !popup ||
        store.state.nestedOpenDialogCount !== 0 ||
        !platform.os.android
      ) {
        return undefined
      }
      const win = ownerWindow(popup) as Window & {
        CloseWatcher?: new () => EventTarget & { destroy(): void }
      }
      if (!win.CloseWatcher) return undefined
      const watcher = new win.CloseWatcher()
      const cancel = (event: Event) => {
        if (!open()) return
        const details = createChangeEventDetails(REASONS.closeWatcher, event)
        // One close request per user activation can be prevented; a later one closes anyway.
        if (!event.cancelable) details.cancel = NOOP
        store.setOpen(false, details)
        if (details.isCanceled) event.preventDefault()
      }
      // The browser destroys the watcher before `close`: the request is handled from `cancel`.
      watcher.addEventListener('cancel', cancel)
      return () => {
        watcher.removeEventListener('cancel', cancel)
        watcher.destroy()
      }
    },
  )

  // The viewport's and the root font's sizes the snap points resolve against.
  effects.add(
    () => [store.state.mounted, store.state.viewportElement],
    () => {
      if (!store.state.mounted) return undefined
      const element = store.state.viewportElement
      const measure = () => {
        const html = ownerDocument(element).documentElement
        const fontSize = Number.parseFloat(getComputedStyle(html).fontSize)
        update({
          viewportHeight: element ? element.offsetHeight : html.clientHeight,
          ...(Number.isFinite(fontSize) && { rootFontSize: fontSize }),
        })
      }
      measure()
      if (!element || typeof ResizeObserver !== 'function') return undefined
      const observer = new ResizeObserver(measure)
      observer.observe(element)
      return () => observer.disconnect()
    },
  )

  function bindPopup(element: HTMLElement, part: PopupPart) {
    const release = bindings.bindPopup(element, part)
    const cleanups: (() => void)[] = []
    const add = (deps: () => unknown[], run: () => Cleanup) => cleanups.push(effects.add(deps, run))
    let measuredHeight = extra().popupHeight
    const measure = () => {
      const height = element.offsetHeight
      if (measuredHeight > 0 && extra().frontmostHeight > measuredHeight && height > measuredHeight)
        return
      if (measuredHeight > 0 && extra().hasNestedDrawer) {
        onPopupHeightChange(measuredHeight)
        return
      }
      if (height === measuredHeight) return
      measuredHeight = height
      onPopupHeightChange(height)
    }
    add(
      () => [store.state.mounted, nestedDrawerOpen()],
      () => {
        if (!store.state.mounted) {
          measuredHeight = 0
          onPopupHeightChange(0)
          return undefined
        }
        registerSwipeVars(ownerWindow(element))
        measure()
        if (typeof ResizeObserver !== 'function') return undefined
        const observer = new ResizeObserver(measure)
        observer.observe(element)
        return () => observer.disconnect()
      },
    )
    const progress = context.nestedSwipeProgressStore
    const writeProgress = () =>
      element.style.setProperty(
        SWIPE_PROGRESS,
        `${progress.getSnapshot() > 0 ? progress.getSnapshot() : 0}`,
      )
    writeProgress()
    const stopProgress = progress.subscribe(writeProgress)
    const report = (deps: () => unknown[], run: () => Cleanup) =>
      cleanups.push(reports.add(deps, run))
    report(
      () => [extra().frontmostHeight, open()],
      () => {
        if (!open()) return undefined
        context.notifyParentFrontmostHeight?.(extra().frontmostHeight)
        return () => context.notifyParentFrontmostHeight?.(0)
      },
    )
    report(
      () => [open(), store.state.transitionStatus],
      () => {
        if (!context.notifyParentHasNestedDrawer) return undefined
        context.notifyParentHasNestedDrawer(open() || store.state.transitionStatus === 'ending')
        return () => context.notifyParentHasNestedDrawer?.(false)
      },
    )
    // A swipe area's open gesture writes the popup's movement again after each render resets it.
    const stopPatched = part.watchProps?.(() => {
      for (const reapply of Array.from(areas)) reapply()
    })
    if (process.env.NODE_ENV !== 'production') {
      queueMicrotask(() => {
        if (!element.isConnected || store.state.viewportElement) return
        error(
          '<Drawer.Popup> expected to be rendered within <Drawer.Viewport>. Omitting the ' +
            'viewport disables drawer swipe handling and touch scroll locking. Wrap ' +
            '<Drawer.Popup> in <Drawer.Viewport>.',
        )
      })
    }
    return () => {
      stopPatched?.()
      for (const cleanup of cleanups.splice(0).reverse()) cleanup()
      stopProgress()
      element.style.setProperty(SWIPE_PROGRESS, '0')
      release()
    }
  }

  const parentNotify = () => (parentDrawer(instance) ? context : undefined)

  function bindViewport(element: HTMLElement) {
    const release = bindings.bindViewport(element)
    const controller = new DrawerViewportController(
      () => ({
        open: open(),
        mounted: store.state.mounted,
        nested: store.state.nested,
        nestedDrawerOpen: nestedDrawerOpen(),
        viewportElement: store.state.viewportElement,
        popupElement: store.state.popupElement,
        swipeDirection: options().swipeDirection,
        snapToSequentialPoints: options().snapToSequentialPoints,
        frontmostHeight: extra().frontmostHeight,
        notifyParentSwipingChange: parentNotify()?.notifyParentSwipingChange,
        notifyParentSwipeProgressChange: parentNotify()?.notifyParentSwipeProgressChange,
        swipeAreaActive: context.swipeAreaActiveRef.current,
        snapPoints: options().snapPoints,
        resolvedSnapPoints: snapPointsMeasured().points,
        activeSnapPoint: snapPoint(),
        activeSnapPointOffset: snapPointsMeasured().offset,
        popupHeight: extra().popupHeight,
        setActiveSnapPoint,
        visualStateStore: providerApi()?.visualStateStore,
        virtualKeyboard: keyboardConnected(instance) ? drawerVirtualKeyboard(instance) : undefined,
        setSwipeRelease(value, sync) {
          if (sync) base.flushSync(() => update({ swipeStrength: value }))
          else update({ swipeStrength: value })
        },
        onSwipeStateChange(state) {
          update({
            swiping: state.swiping,
            dragDismissed: state.dragDismissed,
            swipeVersion: extra().swipeVersion + 1,
          })
        },
      }),
      store as never,
    )
    viewport = controller
    const virtualKeyboard = new DrawerVirtualKeyboardController(() => ({
      open: open(),
      mounted: store.state.mounted,
      modal: store.state.modal,
      nestedDrawerOpen: store.state.nestedOpenDialogCount > 0,
      viewportElement: store.state.viewportElement,
    }))
    keyboard = virtualKeyboard
    const cleanups: (() => void)[] = []
    const add = (deps: () => unknown[], run: () => Cleanup) => cleanups.push(effects.add(deps, run))
    add(
      () => [
        store.state.mounted,
        nestedDrawerOpen(),
        open(),
        store.state.popupElement,
        options().swipeDirection,
        store.state.viewportElement,
        keyboardConnected(instance),
      ],
      () => controller.syncTouchMoveListener(),
    )
    add(
      () => [
        snapPointsMeasured().offset,
        extra().frontmostHeight,
        store.state.nested,
        open(),
        snapPointsMeasured().points,
        options().snapPoints,
        options().swipeDirection,
        extra().swiping,
        providerApi(),
      ],
      () => controller.syncSnapPointProgress(),
    )
    cleanups.push(
      reports.add(
        () => [open()],
        () => controller.syncParentSwipeProgress(),
      ),
    )
    add(
      () => [open()],
      () => controller.syncOpen(),
    )
    add(
      () => [providerApi()],
      () => controller.syncUnmount(),
    )
    add(
      () => [
        keyboardConnected(instance),
        store.state.modal,
        store.state.mounted,
        store.state.nestedOpenDialogCount > 0,
        open(),
        store.state.viewportElement,
      ],
      () => (keyboardConnected(instance) ? virtualKeyboard.syncListeners() : undefined),
    )
    return () => {
      for (const cleanup of cleanups.splice(0).reverse()) cleanup()
      controller.dispose()
      virtualKeyboard.dispose()
      if (viewport === controller) viewport = null
      if (keyboard === virtualKeyboard) keyboard = null
      release()
    }
  }

  function viewportEvent(type: string, event: Event, element: Element) {
    const controller = viewport
    if (!controller) return
    const given = input(event, element)
    if (type === 'pointerdown') controller.handlePointerDown(given)
    else if (type === 'pointermove') controller.handlePointerMove(given)
    else if (type === 'pointerup') controller.handlePointerUp(given)
    else if (type === 'pointercancel') controller.handlePointerCancel(given)
    else if (type === 'touchstart') controller.handleTouchStart(given)
    else if (type === 'touchend') controller.handleTouchEnd(given)
    else if (type === 'touchcancel') controller.handleTouchCancel(given)
  }

  function bindBackdrop(element: HTMLElement) {
    return bindings.bindBackdrop(element)
  }

  // Swipe areas: an open gesture on an invisible area, registered as a trigger.
  const swipes = new WeakMap<Element, { swipe: SwipeDismissController; enabled: () => boolean }>()

  function bindSwipeArea(element: HTMLElement, part: PopupPart) {
    base.connect()
    const props = () => part.props
    const id = () => props().key as string | undefined
    const direction = () =>
      (props().swipeDirection ??
        OPPOSITE_SWIPE_DIRECTION[
          options().swipeDirection as DrawerSwipeDirection
        ]) as DrawerSwipeDirection
    const dismissDirection = () => OPPOSITE_SWIPE_DIRECTION[direction()]
    const horizontal = () => dismissDirection() === 'left' || dismissDirection() === 'right'
    const registration = new TriggerRegistration()
    passiveTriggers.add(element)
    let active = false
    let startEvent: SwipeDismissNativeEvent | null = null
    let openedBySwipe = false
    const delta = { x: 0, y: 0 }
    let closedOffset: number | null = null
    let applied = false
    let popupElement: HTMLElement | null = null
    let backdropElement: HTMLElement | null = null
    let popupTransition: string | null = null
    let releaseGuard: () => void = NOOP
    const enabled = () => !props().disabled && (!open() || active)
    const setActive = (next: boolean) => {
      active = next
      kernel.set('areaActive', next ? (id() ?? null) : null)
      effects.flush()
    }
    const disableDismiss = () => {
      releaseGuard()
      store.context.outsidePressEnabledRef.current = false
    }
    const enableDismissAfterRelease = () => {
      releaseGuard()
      const doc = ownerDocument(element)
      // The release's trailing click (a physical click with no `pointerdown` of its own) must not
      // dismiss the drawer the gesture opened; a click-only activation still re-enables it.
      const restore = (event?: MouseEvent) => {
        if (event?.type === 'click' && event.detail !== 0 && !isVirtualClick(event)) return
        releaseGuard = NOOP
        doc.removeEventListener('pointerdown', restore, true)
        doc.removeEventListener('click', restore, true)
        store.context.outsidePressEnabledRef.current = true
      }
      releaseGuard = restore
      doc.addEventListener('pointerdown', restore, true)
      doc.addEventListener('click', restore, true)
    }
    const sizeOf = (popup: HTMLElement) => {
      const size = horizontal() ? popup.offsetWidth : popup.offsetHeight
      return size > 0 ? size : null
    }
    const closedOffsetOf = (popup: HTMLElement) => {
      const offset = sizeOf(popup)
      if (offset == null) return null
      const transform = getElementTransform(popup)
      const moved = horizontal() ? transform.x : transform.y
      return Number.isFinite(moved) && Math.abs(moved) > 0.5
        ? Math.min(offset, Math.abs(moved))
        : offset
    }
    const openThreshold = () => {
      const popup = store.context.popupRef.current
      const size = popup ? sizeOf(popup) : null
      return size == null ? FALLBACK_SWIPE_OPEN_THRESHOLD : size * SWIPE_OPEN_RATIO
    }
    const applyMovement = () => {
      const popup = store.context.popupRef.current as HTMLElement | null
      if (!popup || !open() || !store.state.mounted) return
      closedOffset ??= closedOffsetOf(popup)
      if (closedOffset === null) return
      const displacement = Math.max(0, getDisplacement(direction(), delta.x, delta.y))
      const damped =
        displacement > closedOffset
          ? closedOffset + Math.sqrt(displacement - closedOffset)
          : displacement
      const sign = dismissDirection() === 'left' || dismissDirection() === 'up' ? -1 : 1
      const movement = (closedOffset - damped) * sign
      const openProgress = clamp(displacement / closedOffset, 0, 1)
      popup.style.setProperty(SWIPE_MOVEMENT_X, `${horizontal() ? movement : 0}px`)
      popup.style.setProperty(SWIPE_MOVEMENT_Y, `${horizontal() ? 0 : movement}px`)
      popup.setAttribute(SWIPING, '')
      popupElement = popup
      popupTransition ??= popup.style.transition
      popup.style.transition = 'none'
      const backdrop = store.context.backdropRef.current
      const frontmostHeight = extra().frontmostHeight
      if (backdrop) {
        backdrop.setAttribute(SWIPING, '')
        backdropElement = backdrop
        backdrop.style.setProperty(SWIPE_PROGRESS, `${clamp(1 - openProgress, 0, 1)}`)
        if (openProgress > 0 && frontmostHeight > 0) {
          backdrop.style.setProperty(DRAWER_HEIGHT, `${frontmostHeight}px`)
        } else backdrop.style.removeProperty(DRAWER_HEIGHT)
      }
      providerApi()?.visualStateStore.set({
        swipeProgress: openProgress,
        frontmostHeight: openProgress > 0 ? frontmostHeight : 0,
      })
      applied = true
      context.swipeAreaActiveRef.current = true
    }
    const clearStyles = () => {
      if (popupElement) {
        popupElement.style.removeProperty(SWIPE_MOVEMENT_X)
        popupElement.style.removeProperty(SWIPE_MOVEMENT_Y)
        popupElement.removeAttribute(SWIPING)
        if (popupTransition !== null) popupElement.style.transition = popupTransition
      }
      popupTransition = null
      if (backdropElement) {
        backdropElement.removeAttribute(SWIPING)
        backdropElement.style.setProperty(SWIPE_PROGRESS, '0')
        backdropElement.style.removeProperty(DRAWER_HEIGHT)
      }
      providerApi()?.visualStateStore.set({ swipeProgress: 0, frontmostHeight: 0 })
      applied = false
      popupElement = null
      backdropElement = null
      context.swipeAreaActiveRef.current = false
    }
    const details = (event?: SwipeDismissNativeEvent) =>
      createChangeEventDetails(REASONS.swipe, event, element)
    const resetInteraction = () => {
      startEvent = null
      openedBySwipe = false
      closedOffset = null
      setActive(false)
    }
    const finish = () => {
      resetInteraction()
      enableDismissAfterRelease()
      delta.x = 0
      delta.y = 0
      clearStyles()
    }
    const swipe = new SwipeDismissController(() => ({
      enabled: enabled(),
      directions: [direction()],
      getElement: () => element,
      trackDrag: false,
      movementCssVars: { x: SWIPE_MOVEMENT_X, y: SWIPE_MOVEMENT_Y },
      onSwipeStart(event) {
        disableDismiss()
        startEvent = event
        openedBySwipe = false
        setActive(true)
        delta.x = 0
        delta.y = 0
      },
      onProgress(_progress, progressDetails) {
        if (!progressDetails || !startEvent) return
        delta.x = progressDetails.deltaX
        delta.y = progressDetails.deltaY
        if (progressDetails.direction !== direction()) return
        const displacement = getDisplacement(direction(), delta.x, delta.y)
        if (!openedBySwipe && displacement < MIN_SWIPE_START_DISTANCE) return
        if (!openedBySwipe && !open()) {
          openedBySwipe = true
          store.setOpen(true, details(startEvent))
        }
        applyMovement()
      },
      onRelease({
        event,
        direction: released,
        deltaX,
        deltaY,
        releaseVelocityX,
        releaseVelocityY,
      }) {
        const displacement = getDisplacement(direction(), deltaX, deltaY)
        const velocity = getDisplacement(direction(), releaseVelocityX, releaseVelocityY)
        const shouldOpen =
          released === direction() &&
          (displacement >= openThreshold() || velocity >= SWIPE_OPEN_VELOCITY) &&
          !props().disabled
        if (shouldOpen) {
          if (!open()) store.setOpen(true, details(event))
        } else if (openedBySwipe && open()) {
          store.setOpen(false, details(event))
        }
        finish()
        return false
      },
      onCancel: finish,
      onStateChange(state) {
        kernel.set('areaSwiping', state.swiping ? (id() ?? null) : null)
      },
    }))
    swipes.set(element, { swipe, enabled })
    const reapply = () => {
      if (active && applied) applyMovement()
    }
    areas.add(reapply)
    const cleanups: (() => void)[] = []
    cleanups.push(
      effects.add(
        () => [id()],
        () => registration.register(store, id(), element),
      ),
    )
    cleanups.push(
      effects.add(
        () => [enabled()],
        () => {
          if (enabled()) return
          if (active) enableDismissAfterRelease()
          swipe.reset()
          delta.x = 0
          delta.y = 0
          clearStyles()
          resetInteraction()
        },
      ),
    )
    const stopProps = part.watchProps?.(() => {
      effects.flush()
      reapply()
    })
    return () => {
      stopProps?.()
      for (const cleanup of cleanups.splice(0).reverse()) cleanup()
      areas.delete(reapply)
      swipes.delete(element)
      swipe.dispose()
      registration.register(store, id(), null)
      passiveTriggers.delete(element)
      releaseGuard()
      store.context.outsidePressEnabledRef.current = true
    }
  }

  function swipeAreaEvent(type: string, event: Event, element: Element) {
    const area = swipes.get(element)
    if (!area || !area.enabled()) return
    const { swipe } = area
    const pointer = type.startsWith('pointer')
    if (pointer && (event as PointerEvent).pointerType === 'touch') return
    const given = input(event, element)
    if (type === 'pointerdown' || type === 'touchstart') {
      swipe.handleStart(given)
      // Native text selection and drag gestures would compete with the open drag.
      if (pointer && event.cancelable) event.preventDefault()
    } else if (type === 'pointermove' || type === 'touchmove') swipe.handleMove(given)
    else swipe.handleEnd(given)
  }

  const api = {
    ...dialog,
    context,
    update,
    flush,
    keyboard: () => keyboard,
    setActiveSnapPoint,
    onPopupHeightChange,
    onNestedFrontmostHeightChange,
    bindPopup: keep(bindPopup),
    // Unmounted with the commit, as upstream's layout effects: the provider's state clears then.
    bindViewport,
    bindBackdrop: keep(bindBackdrop),
    bindSwipeArea: keep(bindSwipeArea),
    viewportEvent,
    swipeAreaEvent,
    commit: () => reports.flush(),
    retire: () => setLive(false),
    revive: () => setLive(true),
    destroy() {
      stopReports()
      stopOptions()
      stopHydrated()
      dialog.destroy()
    },
  }
  flush()
  return api
}

export type DrawerRuntime = ReturnType<typeof createDrawerRuntime>
