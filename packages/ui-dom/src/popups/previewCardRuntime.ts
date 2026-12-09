import { Dismiss, DISMISS_CAPTURE_KEYS } from './dismiss'
import { isVirtualClick } from './event'
import { FocusInteraction } from './focusInteraction'
import { connectHoverOpenChange, connectHoverTrigger } from './hoverInteractions'
import { getHoverIntent } from './hoverIntent'
import { createInlineMiddleware, getInlineRectTriggerHandlers } from './inlineRect'
import { connectHoverPopupPart } from './popoverRuntime'
import { bindPortalElement } from './popupFocus'
import { previewCardRuntimePreset } from './popupRuntimePresets'
import {
  at,
  connectDismiss,
  createPopupRuntime,
  popupEvent,
  RuntimeStore,
  wakeClaim,
} from './popupRuntime'
import type { Cleanup, PopupKernel, PopupPart } from './popupRuntime'
import { createPopupPositioner } from './popupPositioner'
import { createPositionerViewport } from './popupPositionerViewport'
import {
  createInitialPreviewCardContext,
  createInitialPreviewCardState,
  preparePreviewCardOpenChange,
  preparePreviewCardUnmount,
  previewCardStoreSelectors,
} from './previewCardStore'
import type { PreviewCardState } from './previewCardStore'
import { safePolygon } from './safePolygon'
import { applyTriggerData, TriggerRegistration } from './triggerRegistration'

type State = PreviewCardState<unknown>
type Props = Record<string, any>
interface TriggerEntry {
  hover: Props
  focus: FocusInteraction
  wokeBy: (event: Event) => boolean
}

/**
 * Preview Card on the popup layer (01 · Popup layer, BN-479): its store, the shared runtime's
 * open path, and dom's controllers wired to the parts' elements as they bind: `Dismiss`, the hover
 * intent with the safe polygon, `FocusInteraction` with the open delay, and the `inline`
 * middleware that anchors the card to the hovered line of a wrapped link.
 */
export function createPreviewCardRuntime(kernel: PopupKernel) {
  const options = () => kernel.options
  const flushSync = (fn: () => void) =>
    (
      (options().renderer as { flushSync?(fn: () => void): void } | undefined)?.flushSync ??
      ((f: () => void) => f())
    )(fn)
  const initial = options()
  const context = createInitialPreviewCardContext<any>()
  const store = new RuntimeStore<State>(
    createInitialPreviewCardState(
      {
        open: Boolean(initial.defaultOpen),
        openProp: initial.open,
        activeTriggerId: initial.defaultTriggerId ?? null,
        triggerIdProp: initial.triggerId,
        mounted: Boolean(initial.open ?? initial.defaultOpen),
      },
      undefined,
    ),
    context,
    previewCardStoreSelectors,
    {
      prepareOpenChange: (open, details) =>
        preparePreviewCardOpenChange(context, open, details) as Partial<State>,
      prepareUnmount: () => preparePreviewCardUnmount(context) as Partial<State>,
    },
    flushSync,
  )
  const base = createPopupRuntime(kernel, { store, preset: previewCardRuntimePreset })
  const positioner = createPopupPositioner(base)
  const { effects, tree, keep } = base
  const intent = getHoverIntent(store as never, flushSync)
  const opened = () => store.select('open') as boolean

  // The root's effects (`usePopupRoot`, `PreviewCardRoot`).
  base.addRootEffects(true)
  effects.add(
    () => [store.select('activeTriggerId'), opened()],
    () => {
      if (opened() && store.select('activeTriggerId') == null) store.set('payload', undefined)
    },
  )

  // `PreviewCardInteractions`: `useDismiss`, while open, mounted or with a handle.
  const interactive = () => opened() || store.state.mounted || options().handle != null
  const dismiss = new Dismiss(() => ({
    store: store as never,
    tree: tree(),
    open: opened(),
    enabled: true,
    escapeKey: true,
    outsidePress: true,
    outsidePressEvent: 'sloppy',
    referencePress: () => false,
    bubbles: undefined,
    isVirtualClick,
  }))
  const { referenceProps, floatingProps } = connectDismiss(base, dismiss, interactive)
  const reactTreeProps: Props = {}
  for (const key of DISMISS_CAPTURE_KEYS) {
    reactTreeProps[key] = (event: unknown) => floatingProps[key](event)
  }

  // Triggers.
  const triggers = new WeakMap<Element, TriggerEntry>()
  function bindTrigger(element: HTMLElement, part: PopupPart) {
    base.connect()
    const props = () => part.props
    const id = () => props().key as string | undefined
    const delay = () => (props().delay as number | undefined) ?? 600
    const closeDelay = () => (props().closeDelay as number | undefined) ?? 300
    const data = () => ({ payload: props().payload, closeDelay: closeDelay() })
    const registration = new TriggerRegistration()
    const register = () => {
      registration.register(store, id(), element)
      applyTriggerData(store, id(), element, data())
    }
    register()
    const cleanups: (() => void)[] = []
    const add = (deps: () => unknown[], run: () => Cleanup) => cleanups.push(effects.add(deps, run))
    add(
      () => [id()],
      () => register(),
    )
    add(
      () => [store.select('isMountedByTrigger', id()), ...Object.values(data())],
      () => {
        if (store.select('isMountedByTrigger', id())) {
          store.update({ activeTriggerElement: element, ...data() } as Partial<State>)
        }
      },
    )

    // `useHoverTriggerInteraction` with `move: false`: upstream's native enter and leave listeners.
    const polygon = safePolygon()
    const isHoverCloseActive = { current: false }
    const hover = {
      delay: {
        get current() {
          return () => ({ open: delay(), close: closeDelay() })
        },
      },
      restMs: { current: 0 },
      handleClose: { current: polygon },
      enabled: { current: true },
      isHoverCloseActive,
      triggerElementRef: { current: element },
      mouseOnly: true,
      get tree() {
        return tree()
      },
      shouldOpen: () => true,
    }
    add(
      () => [store.select('isTriggerActive', id())],
      () => {
        if (store.select('isTriggerActive', id())) intent.handleCloseOptions = polygon.__options
      },
    )
    cleanups.push(connectHoverOpenChange(store.context.events, intent, isHoverCloseActive))
    cleanups.push(connectHoverTrigger(intent, element, hover as never, false, false))
    cleanups.push(() => {
      intent.cancelPendingOpen()
      intent.stopSafePolygon()
    })

    // `useFocus` with the open delay.
    const focus = new FocusInteraction(() => ({ store, delay: delay() }))
    cleanups.push(focus.connectWindow())
    cleanups.push(focus.connectOpenChange())

    triggers.set(element, { hover, focus, wokeBy: wakeClaim() })
    const stopProps = part.watchProps?.(effects.flush)
    return () => {
      stopProps?.()
      triggers.delete(element)
      focus.dispose()
      for (const cleanup of cleanups.splice(0).reverse()) cleanup()
      registration.register(store, id(), null)
    }
  }

  /** A trigger's native event, after the author's handler (rule 9), in upstream's handler order. */
  function triggerEvent(type: string, event: Event, element: Element, props: Props) {
    const entry = triggers.get(element)
    if (!entry) return
    const woken = entry.wokeBy(event)
    const synthetic = at(event, element)
    const root = interactive()
    const inline = getInlineRectTriggerHandlers(
      store.context.inlineRectCoordsRef,
      store.select('isOpenedByTrigger', props.key) as boolean,
    )
    switch (type) {
      case 'pointerdown':
        if (root) referenceProps.onPointerDown(synthetic)
        intent.pointerType = (event as PointerEvent).pointerType
        break
      case 'pointerenter':
        intent.pointerType = (event as PointerEvent).pointerType
        break
      case 'mouseenter':
        inline.onMouseEnter(synthetic)
        if (woken) intent.onTriggerMouseEnter(event as MouseEvent, entry.hover as never)
        break
      case 'mousemove':
        inline.onMouseMove(synthetic)
        intent.onTriggerMouseMove(synthetic, {
          restMs: entry.hover.restMs,
          mouseOnly: true,
          shouldOpen: entry.hover.shouldOpen,
        })
        break
      case 'mouseleave':
        entry.focus.referenceProps.onMouseLeave()
        if (woken) intent.onTriggerMouseLeave(event as MouseEvent, entry.hover as never)
        break
      case 'focus':
        inline.onFocus()
        entry.focus.referenceProps.onFocus(synthetic)
        break
      case 'blur':
        entry.focus.referenceProps.onBlur(synthetic)
        break
      case 'keydown':
        if (root) referenceProps.onKeyDown(synthetic)
        break
      case 'click':
        if (root) referenceProps.onClick(synthetic)
        break
      default:
    }
  }

  // Positioner: `usePopupPositioner` with the `inline` middleware, updated as it opens.
  const inline = createInlineMiddleware(store.context.inlineRectCoordsRef)
  function bindPositioner(element: HTMLElement, part: PopupPart) {
    return positioner.bindPositioner(element, part, {
      inline,
      extend(add, anchored) {
        add(
          () => [opened(), store.state.mounted],
          () => {
            if (opened() && store.state.mounted) anchored.update()
          },
        )
      },
    })
  }

  // Popup: `useHoverPopupInteraction`.
  function bindPopup(element: HTMLElement) {
    const stopHover = connectHoverPopupPart(base, intent, {
      enabled: () => true,
      closeDelay: () => store.state.closeDelay,
    })
    const release = base.bindPopupElement(element)
    return () => {
      release()
      stopHover()
    }
  }

  const api = {
    ...base.api,
    reactTreeProps,
    bindTrigger,
    triggerEvent,
    bindPortal: keep((element: HTMLElement, part) => bindPortalElement(base, element, part)),
    bindPositioner: keep(bindPositioner),
    bindPopup: keep(bindPopup),
    popupEvent: (type: string, event: Event) => popupEvent(floatingProps, type, event),
    bindArrow: keep(positioner.bindArrow),
    bindViewport: keep(createPositionerViewport(base)),
    destroy() {
      base.destroy()
      dismiss.dispose()
      intent.cancel()
    },
  }
  base.mirror()
  return api
}

export type PreviewCardRuntime = ReturnType<typeof createPreviewCardRuntime>
