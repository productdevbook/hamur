import { createChangeEventDetails, REASONS } from '@hamur/ui-core'
import { getBackdropClipPath, shouldTouchOpenLockScroll } from './anchoredScrollLock'
import { createAnimationsFinished } from './animations'
import { Dismiss, DISMISS_CAPTURE_KEYS } from './dismiss'
import { isVirtualClick } from './event'
import { connectHoverOpenChange, connectHoverPopup } from './hoverInteractions'
import { getHoverIntent } from './hoverIntent'
import { popoverRuntimePreset } from './popupRuntimePresets'
import {
  createInitialPopoverContext,
  createInitialPopoverState,
  popoverStoreSelectors,
  preparePopoverOpenChange,
  preparePopoverUnmount,
} from './popoverStore'
import type { PopoverState } from './popoverStore'
import { getPopoverOutsidePressEvent, isPopoverFocusManagerModal } from './popoverInteractions'
import { placeTriggerGuardAfterPortalNode } from './portalOwner'
import { createFocusLayer } from './popupFocus'
import { createClickTriggers } from './popupTrigger'
import {
  at,
  connectDismiss,
  createGuard,
  createPopupRuntime,
  popupEvent,
  RuntimeStore,
} from './popupRuntime'
import type {
  Cleanup,
  PopupKernel,
  PopupPart,
  PopupRenderer,
  PopupRuntimeBase,
} from './popupRuntime'
import { createPopupPositioner } from './popupPositioner'
import { createPositionerViewport } from './popupPositionerViewport'
import { safePolygon } from './safePolygon'
import { SCROLL_LOCKER } from './scrollLock'
import { tabbable } from './tabbable'
import { Frame, Timeout } from './timeout'
import { createTriggerFocusGuards } from './triggerFocusGuards'
import { createTriggerNotes, keepBeside, warnModalNote } from './triggerNote'
import { TriggerSwitchTransition } from './triggerSwitchTransition'

type State = PopoverState<unknown>
type Props = Record<string, any>

/** What the renderer gives the runtime (01 · Popup layer, As built BN-442). */
export type PopoverRenderer = PopupRenderer
/** A part's context as the slot hooks pass it; `watchProps` follows its props. */
export type PopoverPart = PopupPart
/** The kernel side the runtime writes: its state keys and options. */
export type PopoverKernel = PopupKernel

/** What a primitive on Popover's runtime changes in it. */
export interface PopoverRuntimeConfig {
  /**
   * Whether the popup is a note: focus stays on the trigger, and a press speaks the popup's text in
   * a status region beside it. Never by default.
   */
  announce?: ((options: Props) => boolean) | undefined
}

const COMPOSITE_KEYS = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Home', 'End'])

/** A framework-free popover store: the state and selectors of `popoverStore`. */
export class PopoverStore extends RuntimeStore<State> {
  constructor(state: State, flushSync: (fn: () => void) => void) {
    const context = createInitialPopoverContext<any>()
    super(
      state,
      context,
      popoverStoreSelectors as never,
      {
        prepareOpenChange: (open, details) =>
          preparePopoverOpenChange({ context }, open, details) as Partial<State>,
        prepareUnmount: () => preparePopoverUnmount({ context }) as Partial<State>,
      },
      flushSync,
    )
  }
}

/**
 * Popover on the popup layer (01 · Popup layer, BN-442): the store, the open path through
 * `createPopup`, and dom's controllers (`Dismiss`, `FocusManager`, `HoverIntent`,
 * `AnchoredPosition`) wired to the parts' elements as they bind. The kernel state mirrors what
 * the parts render.
 */
export function createPopoverRuntime(kernel: PopoverKernel, config: PopoverRuntimeConfig = {}) {
  const options = () => kernel.options
  const renderer = () => (options().renderer as PopoverRenderer | undefined) ?? NOOP_FLUSH
  const flushSync = (fn: () => void) => renderer().flushSync(fn)
  const initiallyOpen = Boolean(options().open ?? options().defaultOpen)
  // Woken by its `open` prop (the kernel's initial state is closed): it opens with the enter style.
  const woken = initiallyOpen && !(kernel.instance.state as { open?: boolean }).open
  const store = new PopoverStore(
    createInitialPopoverState(
      {
        open: Boolean(options().defaultOpen),
        openProp: options().open,
        activeTriggerId: options().defaultTriggerId ?? null,
        triggerIdProp: options().triggerId,
        modal: options().modal ?? false,
        mounted: initiallyOpen,
        transitionStatus: woken ? 'starting' : undefined,
      },
      undefined,
    ),
    flushSync,
  )
  let focus: ReturnType<typeof createFocusLayer> | undefined
  const base = createPopupRuntime(kernel, {
    store,
    preset: popoverRuntimePreset,
    syncOptions: (o) =>
      ({ modal: o.modal ?? false, announce: config.announce?.(o) ?? false }) as Partial<State>,
    mirror: () => {
      kernel.set('guards', focus?.guards() ?? false)
      // aria-modal only while the outside is inert to everyone (decision 209, #756).
      kernel.set(
        'modal',
        store.state.modal === true &&
          store.state.focusManagerModal &&
          store.state.openChangeReason !== REASONS.triggerHover,
      )
    },
  })
  const positioner = createPopupPositioner(base)
  const { effects, tree, keep } = base
  const intent = getHoverIntent(store as never, flushSync)
  const notes = createTriggerNotes()
  const local = {
    closeParts: 0,
    backdrop: null as HTMLElement | null,
  }
  focus = createFocusLayer(base)
  const layer = focus

  // The root's effects (`usePopupRoot`, `PopoverRoot`).
  base.addRootEffects(false)
  effects.add(
    () => [store.select('open')],
    () => {
      if (!store.select('open')) {
        if (store.state.openMethod !== null) store.set('openMethod', null)
        store.context.stickIfOpenTimeout.clear()
      }
    },
  )

  // `useDismiss`, rendered while open, mounted or with a handle.
  const dismiss = new Dismiss(() => ({
    store: store as never,
    tree: tree(),
    open: store.select('open'),
    enabled: true,
    escapeKey: true,
    outsidePress: true,
    outsidePressEvent: getPopoverOutsidePressEvent(store.state.modal),
    referencePress: () => false,
    bubbles: undefined,
    isVirtualClick,
  }))
  const interactive = () => store.select('open') || store.state.mounted || options().handle != null
  const { referenceProps, floatingProps } = connectDismiss(base, dismiss, interactive)

  /** The handlers that need the component tree's bubbling: a portaled child's press. */
  const reactTreeProps: Props = {}
  for (const key of DISMISS_CAPTURE_KEYS) {
    reactTreeProps[key] = (event: unknown) => floatingProps[key](event)
  }
  reactTreeProps.onKeyDown = (event: { key: string; stopPropagation(): void }) => {
    const trigger = store.state.activeTriggerElement
    if (COMPOSITE_KEYS.has(event.key) && trigger?.closest('[role="toolbar"]')) {
      event.stopPropagation()
    }
  }

  // Triggers.
  const triggers = createClickTriggers(base, {
    referenceProps,
    data: (props) => ({
      payload: props.payload,
      disabled: Boolean(props.disabled),
      openOnHover: Boolean(props.openOnHover),
      closeDelay: props.closeDelay ?? 0,
    }),
    stickIfOpen: () => store.context.stickIfOpen,
  })

  function bindTrigger(element: HTMLElement, part: PopoverPart) {
    const props = () => part.props
    const extend = (
      add: (deps: () => unknown[], run: () => Cleanup) => void,
      id: () => unknown,
    ) => {
      const hoverEnabled = () =>
        !props().disabled &&
        Boolean(props().openOnHover) &&
        !store.select('isTouchPressOpen', Boolean(props().openOnHover))
      const handleClose = safePolygon()
      const isHoverCloseActive = { current: false }
      const hoverOptions = {
        delay: {
          get current() {
            return { close: props().closeDelay ?? 0 }
          },
        },
        restMs: {
          get current() {
            return props().delay ?? 300
          },
        },
        handleClose: { current: handleClose },
        enabled: {
          get current() {
            return hoverEnabled()
          },
        },
        isHoverCloseActive,
        triggerElementRef: { current: element },
        mouseOnly: true,
        tree: tree(),
        shouldOpen: () => !props().disabled,
      }
      add(
        () => [hoverEnabled(), store.select('isTriggerActive', id())],
        () => {
          if (store.select('isTriggerActive', id())) {
            intent.handleCloseOptions = handleClose.__options
          }
          if (!hoverEnabled()) return undefined
          return connectHoverOpenChange(store.context.events, intent, isHoverCloseActive)
        },
      )
      triggerHovers.set(element, hoverOptions)
      add(
        () => [],
        () => () => {
          triggerHovers.delete(element)
          if (hovered !== element) return
          hovered = undefined
          intent.cancelPendingOpen()
          intent.stopSafePolygon()
        },
      )
      add(
        () => [store.state.announce],
        () => (store.state.announce ? notes.bind(element) : undefined),
      )
      add(
        () => [store.state.announce && store.state.modal !== false],
        () => {
          if (store.state.announce && store.state.modal !== false) warnModalNote()
        },
      )
      const guards = createTriggerFocusGuards(
        store as never,
        () => element,
        flushSync,
        () => {
          const popup = store.state.popupElement
          return !store.state.announce || (popup !== null && tabbable(popup).length > 0)
        },
      )
      add(
        () => [store.select('hasTriggerFocusGuards', id()), store.state.announce],
        () => {
          if (!store.select('hasTriggerFocusGuards', id())) return undefined
          const doc = element.ownerDocument
          const before = createGuard(doc, (event) =>
            guards.handlePreFocusGuardFocus(at(event, before)),
          )
          const after = createGuard(doc, (event) => guards.handleFocusTargetFocus(at(event, after)))
          const kept = store.state.announce
            ? [keepBeside(element, before, 'before'), keepBeside(element, after, 'after')]
            : []
          if (!store.state.announce) {
            element.before(before)
            element.after(after)
            placeTriggerGuardAfterPortalNode(after, store.state.positionerElement)
          }
          store.context.beforeTriggerFocusGuardRef.current = before
          store.context.triggerFocusTargetRef.current = after
          return () => {
            for (const { stop } of kept) stop()
            before.remove()
            after.remove()
            if (store.context.beforeTriggerFocusGuardRef.current === before) {
              store.context.beforeTriggerFocusGuardRef.current = null
            }
            if (store.context.triggerFocusTargetRef.current === after) {
              store.context.triggerFocusTargetRef.current = null
            }
          }
        },
      )
    }
    return triggers.bind(element, part, extend)
  }
  const triggerHovers = new WeakMap<Element, Props>()
  /** The trigger the shared hover intent last heard from: its pending open and safe polygon. */
  let hovered: Element | undefined

  /** A trigger's native event, after the author's handler (rule 9). */
  function triggerEvent(type: string, event: Event, element: Element, props: Props) {
    if (props.disabled) {
      if (type === 'click' || type === 'pointerdown') event.preventDefault()
      return
    }
    if (type === 'pointerdown' || type === 'pointerenter') {
      intent.pointerType = (event as PointerEvent).pointerType
    }
    if (triggers.event(type, event, element)) return
    switch (type) {
      case 'mouseenter':
      case 'mouseleave': {
        const hover = triggerHovers.get(element)
        if (!hover?.enabled.current) break
        hovered = element
        if (type === 'mouseenter') intent.onTriggerMouseEnter(event as MouseEvent, hover as never)
        else intent.onTriggerMouseLeave(event as MouseEvent, hover as never)
        break
      }
      case 'mousemove':
        if (props.openOnHover && !store.select('isTouchPressOpen', Boolean(props.openOnHover))) {
          hovered = element
          intent.onTriggerMouseMove(at(event, element), {
            restMs: { current: props.delay ?? 300 },
            mouseOnly: true,
            shouldOpen: () => triggerHovers.get(element)?.shouldOpen() ?? false,
          })
        }
        break
      default:
    }
  }

  // Positioner: `usePopupPositioner`, the trigger switch, the scroll lock, the internal backdrop.
  let placing = false
  /** Makes a trigger the active one of a popup that opened with none given: no move to animate. */
  function placeAtTrigger(id: string) {
    placing = true
    store.set('activeTriggerId', id)
    placing = false
  }

  function bindPositioner(element: HTMLElement, part: PopoverPart) {
    return positioner.bindPositioner(element, part, {
      extend(add) {
        const transition = new TriggerSwitchTransition(() => ({
          store: store as never,
          runOnceAnimationsFinish: (fn, signal) =>
            createAnimationsFinished({ getElement: () => element, flush: flushSync }).run(
              fn,
              signal,
            ),
        }))
        add(
          () => [store.select('open')],
          () => transition.syncOpen(store.select('open')),
        )
        add(
          () => [store.state.anchorElement],
          () => transition.syncTrigger(store.state.anchorElement, !placing),
        )
        const trueModal = () =>
          store.state.modal === true && store.state.openChangeReason !== REASONS.triggerHover
        let touchLock = false
        const measure = new Frame()
        const measureTouchLock = () => {
          touchLock = shouldTouchOpenLockScroll(
            store.select('open') && trueModal(),
            store.state.openMethod === 'touch',
            element,
          )
          effects.flush()
        }
        add(
          () => [store.select('open') && trueModal(), store.state.openMethod === 'touch'],
          () => {
            measureTouchLock()
            // A kept-mounted positioner is still `hidden` until the renderer commits the open.
            if (element.hidden) measure.request(measureTouchLock)
            return () => measure.cancel()
          },
        )
        const locked = () =>
          store.select('open') && trueModal() && (store.state.openMethod !== 'touch' || touchLock)
        add(
          () => [locked(), store.state.activeTriggerElement],
          () => {
            if (!locked()) return undefined
            return SCROLL_LOCKER.acquire(store.state.activeTriggerElement)
          },
        )
        add(
          () => [store.state.mounted && trueModal(), store.state.activeTriggerElement],
          () => {
            if (!(store.state.mounted && trueModal())) return undefined
            const backdrop = element.ownerDocument.createElement('div')
            backdrop.setAttribute('role', 'presentation')
            backdrop.setAttribute('data-base-ui-inert', '')
            const clipPath = getBackdropClipPath(store.state.activeTriggerElement)
            backdrop.style.cssText = `position:fixed;inset:0;user-select:none;-webkit-user-select:none;${
              clipPath ? `clip-path:${clipPath};` : ''
            }`
            element.before(backdrop)
            local.backdrop = backdrop
            effects.flush()
            const stopInert = effects.add(
              () => [store.select('open')],
              () => {
                if (store.select('open')) backdrop.removeAttribute('inert')
                else backdrop.setAttribute('inert', '')
              },
            )
            return () => {
              stopInert()
              backdrop.remove()
              if (local.backdrop === backdrop) local.backdrop = null
            }
          },
        )
      },
    })
  }

  // Popup: `FloatingFocusManager`, the hover popup interaction, the close parts.
  function bindPopup(element: HTMLElement, part: PopoverPart) {
    store.context.popupRef.current = element
    store.set('popupElement', element)
    const cleanups: (() => void)[] = []
    const add = (deps: () => unknown[], run: () => Cleanup) => cleanups.push(effects.add(deps, run))
    add(
      () => [local.closeParts > 0, store.state.modal],
      () => {
        store.set(
          'focusManagerModal',
          isPopoverFocusManagerModal(store.state.modal, local.closeParts > 0),
        )
      },
    )
    cleanups.push(
      layer.connectFocusManager(element, part, {
        disabled: () =>
          !store.state.mounted || store.state.openChangeReason === REASONS.triggerHover,
        modal: () => store.state.focusManagerModal,
        closeOnFocusOut: () => true,
        get initialFocus() {
          return store.state.announce ? () => false : undefined
        },
        nextFocusableElement: store.context.triggerFocusTargetRef,
        previousFocusableElement: () =>
          store.state.activeTriggerElement instanceof HTMLElement
            ? store.state.activeTriggerElement
            : undefined,
        getInsideElements: () => [
          store.context.beforeTriggerFocusGuardRef.current,
          ...store.context.insideElements,
        ],
        beforeContentFocusGuardRef: store.context.beforeContentFocusGuardRef,
        marker: () => local.backdrop,
        refocus: () =>
          part.props.refocusOnTriggerPress &&
          store.state.openChangeReason === REASONS.triggerPress &&
          store.select('activeTriggerId'),
      }),
    )
    const noted = () => store.state.announce && store.select('open')
    // A controlled popup stays open after a press that asks to close it: `state.open` is the request.
    const pressed = () =>
      noted() && store.state.open && store.state.openChangeReason === REASONS.triggerPress
        ? store.state.activeTriggerElement
        : null
    add(
      () => [noted(), pressed()],
      () => (noted() ? notes.open(element, pressed()) : undefined),
    )
    // `useHoverPopupInteraction`.
    const stopHover = connectHoverPopupPart(base, intent, {
      enabled: () => store.state.openOnHover && !store.state.disabled,
      closeDelay: () => store.state.closeDelay,
    })
    const stopProps = part.watchProps?.(effects.flush)
    const unbind = base.popup.bind(element)
    return () => {
      unbind()
      stopProps?.()
      stopHover()
      for (const cleanup of cleanups.splice(0).reverse()) cleanup()
      if (store.context.popupRef.current === element) store.context.popupRef.current = null
      if (store.state.popupElement === element) store.set('popupElement', null)
    }
  }

  function bindClose() {
    base.connect()
    local.closeParts += 1
    effects.flush()
    return () => {
      local.closeParts -= 1
      effects.flush()
    }
  }

  const api = {
    ...base.api,
    reactTreeProps,
    portalGuards: layer.portalGuards,
    closePress(event: Event) {
      store.setOpen(false, createChangeEventDetails(REASONS.closePress, event))
    },
    bindTrigger,
    triggerEvent,
    bindPortal: keep(layer.bindPortal),
    bindPositioner: keep(bindPositioner),
    placeAtTrigger,
    bindPopup: keep(bindPopup),
    popupEvent: (type: string, event: Event) => popupEvent(floatingProps, type, event),
    bindClose,
    bindArrow: keep(positioner.bindArrow),
    bindViewport: keep(createPositionerViewport(base)),
    destroy() {
      base.destroy()
      dismiss.dispose()
      intent.cancel()
      store.context.stickIfOpenTimeout.clear()
    },
  }
  base.mirror()
  return api
}

export type PopoverRuntime = ReturnType<typeof createPopoverRuntime>

const NOOP_FLUSH: PopupRenderer = { flushSync: (fn) => fn() }

/** `useHoverPopupInteraction` while the popup element is bound; returns the release. */
export function connectHoverPopupPart(
  base: PopupRuntimeBase,
  intent: ReturnType<typeof getHoverIntent>,
  config: {
    enabled: () => boolean
    closeDelay: () => number
    /** The enclosing popup's floating tree node; the positioner's own node by default. */
    parentId?: (() => string | null) | undefined
  },
) {
  const { store, effects, elements, tree } = base
  const parentId = config.parentId ?? (() => elements.nodeId ?? null)
  const open = () => store.select('open') as boolean
  const domReference = () => store.select('anchorElement') as Element | null
  const floating = () => store.select('positionerElement') as HTMLElement | null
  const childClosedTimeout = new Timeout()
  const cleanups = [
    effects.add(
      () => [open()],
      () => {
        if (!open()) intent.reset()
      },
    ),
    effects.add(
      () => [config.enabled(), open(), domReference(), floating()],
      () => {
        const anchor = domReference()
        const positioner = floating()
        if (
          config.enabled() &&
          open() &&
          anchor instanceof Element &&
          positioner &&
          intent.blockOutsidePointerEventsForPopup(
            anchor as HTMLElement,
            positioner,
            tree(),
            parentId(),
          )
        ) {
          return intent.restoreOutsidePointerEvents
        }
        return undefined
      },
    ),
    effects.add(
      () => [config.enabled(), floating(), config.closeDelay(), parentId()],
      () => {
        if (!config.enabled()) return undefined
        return connectHoverPopup({
          intent,
          store: store as never,
          tree: tree(),
          parentId: parentId(),
          floating: floating(),
          closeDelay: config.closeDelay(),
          nodeId: undefined,
          childClosedTimeout,
        })
      },
    ),
  ]
  return () => {
    for (const cleanup of cleanups.reverse()) cleanup()
    childClosedTimeout.clear()
    intent.cancelPendingOpen()
    intent.restoreOutsidePointerEvents()
  }
}
