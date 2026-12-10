import { BASE_UI_SWIPE_IGNORE_SELECTOR, LEGACY_SWIPE_IGNORE_SELECTOR } from '@hamur/ui-core'
import type {
  AnyInstance,
  SwipeDirection,
  ToastLike,
  ToastManagerEvent,
  ToastState,
} from '@hamur/ui-core'
import { ownerDocument } from '@hamur/ui-utils/owner'
import { activeElement, contains, getTarget } from '@hamur/ui-utils/shadowDom'
import { isElement } from '@floating-ui/utils/dom'
import {
  measureToastHeight,
  ToastController,
  ToastSwipeController,
  ToastViewportController,
} from '../toast'
import type { ToastStoreHost } from '../toast'
import { createAnimationsFinished } from './animations'
import { AnchoredPosition } from './anchoredPosition'
import type { AnchoredPositionProps, AnchoredPositionResult } from './anchoredPosition'
import { POPUP_COLLISION_AVOIDANCE } from './constants'
import { createPopup } from './popup'
import { topLayerFeature } from './popup-features'
import { toastPreset } from './popup-presets'
import { createEffects } from './popupRuntime'
import type { PopupPart } from './popupRuntime'

type Props = Record<string, any>

/** What the renderer gives the toast runtime: React's `flushSync`, so a removal paints with the exit. */
export interface ToastRenderer {
  flushSync(fn: () => void): void
  /** A root's parts bind after it (web): measure it again as they fill and resize it. */
  observeRoot?: boolean
}

/** Measures again, flushed, when the element's content or size changes; returns the stop. */
function observeHeight(element: HTMLElement, measure: (flush: boolean) => void) {
  if (typeof ResizeObserver !== 'function' || typeof MutationObserver !== 'function') {
    return undefined
  }
  const resizeObserver = new ResizeObserver(() => measure(true))
  const mutationObserver = new MutationObserver(() => measure(true))
  resizeObserver.observe(element)
  mutationObserver.observe(element, { childList: true, subtree: true, characterData: true })
  return () => {
    resizeObserver.disconnect()
    mutationObserver.disconnect()
  }
}

/** A toast as the runtime keeps it: the list's fields, and what the renderer's parts read. */
export interface RuntimeToast extends ToastLike {
  priority?: 'low' | 'high' | undefined
  positionerProps?: (AnchoredPositionProps & Props) | undefined
  [key: string]: unknown
}

/** A keyed part's props: the toast's id and the toast its root renders. */
export interface ToastPartProps {
  key: string
  toast: RuntimeToast
}

export interface ToastSwipeView {
  swiping: boolean
  direction: SwipeDirection | undefined
  style: string
}

const SWIPE_VARS = { x: '--toast-swipe-movement-x', y: '--toast-swipe-movement-y' }
const IGNORE = `${BASE_UI_SWIPE_IGNORE_SELECTOR},${LEGACY_SWIPE_IGNORE_SELECTOR}`
const NOOP_RENDERER: ToastRenderer = { flushSync: (fn) => fn() }
const PLACEMENT_KEYS = [
  'positionMethod',
  'side',
  'sideOffset',
  'align',
  'alignOffset',
  'collisionBoundary',
  'collisionPadding',
  'sticky',
  'arrowPadding',
  'disableAnchorTracking',
  'collisionAvoidance',
] as const

/** The directions a toast's root swipes in: none for an anchored toast. */
const DEFAULT_SWIPE: SwipeDirection[] = ['down', 'right']

export function swipeDirections(props: { toast: RuntimeToast; swipeDirection: unknown }) {
  if (props.toast.positionerProps?.anchor !== undefined) return []
  // A bound part's props are the renderer's, without the slot's default.
  const given = (props.swipeDirection ?? DEFAULT_SWIPE) as SwipeDirection | SwipeDirection[]
  return Array.isArray(given) ? given : [given]
}

/**
 * A positioner's placement: its own props over the toast's `positionerProps`, the side `'top'`
 * by default; an anchor that is not an element places it against nothing.
 */
export function toastPlacement(props: Props): AnchoredPositionProps {
  const fromToast = (props.toast as RuntimeToast).positionerProps ?? {}
  const placed: Props = {}
  for (const key of PLACEMENT_KEYS) placed[key] = props[key] ?? fromToast[key]
  const anchor = props.anchor === undefined ? fromToast.anchor : props.anchor
  placed.anchor = isElement(anchor) ? anchor : null
  placed.side ??= 'top'
  placed.align ??= 'center'
  return placed
}

/** `toastPrimitive`'s api: the list, its timers, the viewport, and each toast's parts. */
export type ToastRuntime = ReturnType<typeof createToastRuntime>

interface Kernel {
  readonly instance: AnyInstance
  set(key: string, value: unknown): void
}

const runtimes = new WeakMap<AnyInstance, ToastRuntime>()

/**
 * The api factory of `toastPrimitive`: one runtime per instance for its whole life. A destroy
 * (an unmount, StrictMode's, a hidden `<Activity>`) suspends its timers and its manager
 * subscription, and the api built again after a keep resumes them with the time they had left.
 */
export function toastApi(context: Kernel & { own(fn: () => void): void }) {
  let runtime = runtimes.get(context.instance)
  if (runtime) runtime.revive()
  else runtimes.set(context.instance, (runtime = createToastRuntime(context)))
  context.own(runtime.retire)
  return runtime
}

export function createToastRuntime(kernel: Kernel) {
  const { instance } = kernel
  const state = () => instance.state as unknown as ToastState<RuntimeToast> & Props
  const effects = createEffects()
  const host: ToastStoreHost<RuntimeToast> = {
    get state() {
      return state()
    },
    set(key, value) {
      kernel.set(key, value)
      effects.flush()
    },
    update(changes) {
      instance.batch(() => {
        for (const key in changes) kernel.set(key, changes[key as keyof typeof changes])
      })
      effects.flush()
    },
  }
  const controller = new ToastController<RuntimeToast>(host)
  const viewport = new ToastViewportController(() => ({ controller, host }))
  const renderer = () => (instance.options as Props).renderer ?? NOOP_RENDERER
  const recalcs = new Map<string, (flush?: boolean) => void>()
  const positions = new Map<string, AnchoredPosition>()
  const arrows = new Map<string, Element>()
  const elements = new Map<string, HTMLElement>()
  const swipes = new WeakMap<Element, ToastSwipeController>()

  /** Writes one toast's entry of a record key (`titles`, `swipes`), or removes it. */
  const put = (key: string, id: string, value: unknown) => {
    const record = state()[key] as Record<string, unknown>
    if (Object.is(record[id], value) || (value === undefined && !(id in record))) return
    const next = { ...record }
    if (value === undefined) delete next[id]
    else next[id] = value
    kernel.set(key, next)
  }

  let manager: { ' subscribe': (fn: (event: ToastManagerEvent) => void) => () => void } | undefined
  let unsubscribe: (() => void) | undefined
  const subscribe = (next: typeof manager) => {
    if (next === manager) return
    unsubscribe?.()
    manager = next
    unsubscribe = next?.[' subscribe'](({ action, options }) => {
      const id = options.id
      if (action === 'promise' && options.promise) controller.promiseToast(options.promise, options)
      else if (action === 'update' && id) controller.updateToast(id, options.updates)
      else if (action === 'close') controller.closeToast(id)
      else controller.addToast(options)
    })
  }
  let resume: (() => void) | undefined = controller.disposeEffect()

  function bindRoot(element: HTMLElement, part: PopupPart) {
    const props = () => part.props as ToastPartProps & { swipeDirection: unknown }
    const ref = { current: element }
    let lastId: string | undefined
    let lastStatus: string | undefined
    const swipe = new ToastSwipeController(() => ({
      directions: swipeDirections(props()),
      ignoreSelector: IGNORE,
      onTouchPress: () => controller.pauseTimers(),
      onSwipeStart: () => host.set('hovering', true),
      onDismiss: () => controller.closeToast(props().toast.id),
      onStateChange: (swiped) =>
        put('swipes', props().key, {
          swiping: swiped.swiping,
          direction: swiped.swipeDirection,
          style: styleText(swipe.getDragStyles(SWIPE_VARS)),
        } satisfies ToastSwipeView),
    }))
    swipes.set(element, swipe)
    // The natural height, measured again by the content's observers with `flushSync` so the
    // stack does not flicker; the list ignores it while the toast is closing.
    const recalc = (flush = false) => {
      const height = measureToastHeight(element)
      const write = () =>
        controller.updateToastInternal(props().toast.id, {
          ref,
          height,
          transitionStatus: undefined,
        })
      if (flush) renderer().flushSync(write)
      else write()
    }
    // A new lifecycle: the first bind, an ending toast added again, or another toast given to
    // the same element, which forgets the swipe of the last one.
    const start = () => {
      const { toast, key } = props()
      recalcs.set(key, recalc)
      const status = toast.transitionStatus
      const unchanged = lastId === toast.id && (status !== 'starting' || lastStatus === status)
      lastStatus = status
      if (unchanged) return
      if (lastId !== undefined) swipe.reset()
      lastId = toast.id
      recalc()
    }
    start()
    const stopObserving = renderer().observeRoot ? observeHeight(element, recalc) : undefined
    const open = () => props().toast.transitionStatus !== 'ending'
    const finished = createAnimationsFinished({
      getElement: () => element,
      flush: (fn) => renderer().flushSync(fn),
    })
    let follow: ((open: boolean) => void) | undefined
    const popup = createPopup({
      preset: toastPreset,
      host: {
        isOpen: open,
        change: () => true,
        write({ mounted }) {
          if (!mounted && !open()) {
            // A framework that renders in its own turn has not shown the exit yet: the element
            // leaves showing it, as `bindPresence` writes it for the other popups.
            element.setAttribute('data-ending-style', '')
            const { key, toast } = props()
            const index = state().toastMetadata.get(key)?.domIndex
            if (index !== undefined)
              elements.get(key)?.style.setProperty('--toast-index', `${index}`)
            controller.removeToast(toast.id)
          }
        },
        watchOpen(fn) {
          follow = fn
          fn(open())
          return () => {
            follow = undefined
          }
        },
        wait(done) {
          const abort = new AbortController()
          finished.run(done, abort.signal)
          return () => abort.abort()
        },
      },
    })
    const unbindPopup = popup.bind(element)
    // A toast first bound while closing has no close to follow: it leaves after its animations.
    const abort = new AbortController()
    if (!open())
      finished.run(() => !open() && controller.removeToast(props().toast.id), abort.signal)
    const stopTouch = swipe.connectTouchGuard(element)
    const stopProps = part.watchProps?.(() => {
      start()
      follow?.(open())
    })
    return () => {
      const { key } = props()
      stopProps?.()
      stopObserving?.()
      abort.abort()
      stopTouch()
      unbindPopup()
      finished.cancel()
      popup.destroy()
      swipe.dispose()
      if (recalcs.get(key) === recalc) recalcs.delete(key)
      put('swipes', key, undefined)
    }
  }

  function rootEvent(type: string, event: Event, element: HTMLElement, props: Props) {
    if (type === 'keydown') {
      if (
        (event as KeyboardEvent).key === 'Escape' &&
        contains(element, activeElement(ownerDocument(element)))
      ) {
        controller.closeToast(props.toast.id)
      }
      return
    }
    const swipe = swipes.get(element)
    if (!swipe || swipeDirections(props as never).length === 0) return
    if (type === 'pointerdown') swipe.handlePointerDown(event as PointerEvent, element)
    else if (type === 'pointermove') swipe.handlePointerMove(event as PointerEvent)
    else swipe.handleSwipeEnd(event as PointerEvent)
  }

  function bindContent(element: HTMLElement, part: PopupPart) {
    const key = () => (part.props as ToastPartProps).key
    const measure = (flush?: boolean) => recalcs.get(key())?.(flush)
    measure()
    return observeHeight(element, measure)
  }

  /** A title or description names its toast by its element's id while it is in the page. */
  function bindLabel(record: 'titles' | 'descriptions', element: Element, part: PopupPart) {
    let key = (part.props as ToastPartProps).key
    let id = element.id
    const write = () => {
      if (!id) return
      put(record, key, id)
    }
    const clear = () => {
      if ((state()[record] as Record<string, string>)[key] === id) put(record, key, undefined)
    }
    write()
    const stop = part.watchProps?.(() => {
      const next = (part.props as ToastPartProps).key
      if (next === key && element.id === id) return
      clear()
      key = next
      id = element.id
      write()
    })
    return () => {
      stop?.()
      clear()
    }
  }

  function bindPositioner(element: HTMLElement, part: PopupPart) {
    const key = (part.props as ToastPartProps).key
    const anchored = new AnchoredPosition(
      () => {
        const placement = toastPlacement(part.props)
        return {
          props: placement,
          collisionAvoidance: placement.collisionAvoidance ?? POPUP_COLLISION_AVOIDANCE,
          rtl: false,
          mounted: true,
          keepMounted: true,
          reference: null,
          domReference: (placement.anchor as Element | null) ?? null,
          floating: element,
          adaptiveOrigin: undefined,
        }
      },
      (result: AnchoredPositionResult) => put('placements', key, result),
      { rootStore: undefined, open: () => true },
    )
    positions.set(key, anchored)
    elements.set(key, element)
    anchored.setArrow(arrows.get(key) ?? null)
    anchored.sync()
    const stop = part.watchProps?.(() => anchored.sync())
    return () => {
      stop?.()
      anchored.dispose()
      if (positions.get(key) === anchored) positions.delete(key)
      if (elements.get(key) === element) elements.delete(key)
      put('placements', key, undefined)
    }
  }

  function bindArrow(element: Element, part: PopupPart) {
    const key = (part.props as ToastPartProps).key
    arrows.set(key, element)
    positions.get(key)?.setArrow(element)
    return () => {
      if (arrows.get(key) === element) arrows.delete(key)
      positions.get(key)?.setArrow(null)
    }
  }

  let portals = 0
  function bindPortal() {
    portals += 1
    return () => {
      portals -= 1
    }
  }

  // The top layer (decision 91), decided once the binds of this pass are done: a Viewport with no
  // Portal bound joins it while it holds a toast. Out of it, it stays rendered in place, so its
  // live region is in the accessibility tree before the first toast.
  function placeInTopLayer(element: HTMLElement) {
    let stop: (() => void) | undefined
    let live = true
    queueMicrotask(() => {
      if (!live || portals) return
      stop = effects.add(
        () => [state().toasts.length > 0],
        () => {
          if (!state().toasts.length) return undefined
          const top = topLayerFeature(element, 'Toast', true)
          top.sync(true)
          return () => {
            top.release()
            element.removeAttribute('popover')
          }
        },
      )
    })
    return () => {
      live = false
      stop?.()
    }
  }

  function bindViewport(element: HTMLElement) {
    host.set('viewport', element)
    const stops = [
      placeInTopLayer(element),
      effects.add(
        () => [state().viewport, state().toasts.length === 0],
        () => viewport.connect(state().toasts.length === 0),
      ),
      effects.add(
        () => [state().toasts.some((toast) => toast.transitionStatus === 'ending')],
        () => viewport.flushMouseLeave(),
      ),
    ]
    return () => {
      for (const stop of stops) stop()
      viewport.dispose()
      if (state().viewport === element) host.set('viewport', null)
    }
  }

  function viewportEvent(type: string, event: Event, current = event.currentTarget as Element) {
    switch (type) {
      case 'mouseover':
      case 'mouseout':
        // `mouseenter`/`mouseleave` of the whole viewport, seen from any of its descendants.
        if (contains(current, (event as MouseEvent).relatedTarget as Element)) break
        if (type === 'mouseover') viewport.handleMouseEnter()
        else viewport.handleMouseLeave()
        break
      case 'mousemove':
        viewport.handleMouseEnter()
        break
      case 'focusin':
      case 'click':
        viewport.handleFocus()
        break
      case 'focusout':
        viewport.handleBlur((event as FocusEvent).relatedTarget)
        break
      case 'pointerdown':
        viewport.handlePointerDown((event as PointerEvent).pointerType)
        break
      case 'pointerup':
      case 'pointercancel':
        viewport.handlePointerEnd((event as PointerEvent).pointerType)
        break
      case 'keydown': {
        const keyboard = event as KeyboardEvent
        const handled = viewport.handleKeyDown({
          key: keyboard.key,
          shiftKey: keyboard.shiftKey,
          defaultPrevented: keyboard.defaultPrevented,
          nativeTarget: getTarget(keyboard),
          stopPropagation: () => keyboard.stopPropagation(),
        })
        if (handled) keyboard.preventDefault()
        break
      }
      default:
    }
  }

  return {
    controller,
    host,
    add: controller.addToast,
    close: controller.closeToast,
    update: controller.updateToast,
    promise: controller.promiseToast,
    /**
     * After each commit, with the options it rendered: the provider's `timeout` and `limit` (a
     * render that never commits changes neither) and the manager it listens to.
     */
    commit(options: Props = instance.options as Props) {
      resume ??= controller.disposeEffect()
      controller.syncProviderProps(options.timeout ?? 5000, options.limit ?? 3)
      subscribe(options.toastManager)
    },
    retire: () => {
      resume?.()
      resume = undefined
      subscribe(undefined)
    },
    revive() {
      resume ??= controller.disposeEffect()
    },
    bindRoot,
    rootEvent,
    bindContent,
    bindLabel,
    bindPositioner,
    bindArrow,
    bindPortal,
    bindViewport,
    viewportEvent,
    guardFocus: (event: FocusEvent) => viewport.handleFocusGuard(event.relatedTarget),
    closePress: (key: string) => controller.closeToast(key),
    closeFocus(key: string, focused: boolean) {
      if (focused) kernel.set('closeFocus', key)
      else if ((state().closeFocus as { value: unknown }).value === key)
        kernel.set('closeFocus', null)
    },
  }
}

function styleText(styles: Record<string, string | undefined>) {
  let text = ''
  for (const name in styles) {
    if (styles[name] !== undefined) text += `${name}: ${styles[name]};`
  }
  return text
}
