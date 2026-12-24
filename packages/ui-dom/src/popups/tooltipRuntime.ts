import { addEventListener } from '@hamur/ui-utils/addEventListener'
import { closest, contains, getTarget } from '@hamur/ui-utils/shadowDom'
import { getWindow, isElement } from '@floating-ui/utils/dom'
import { createChangeEventDetails, REASONS } from '@hamur/ui-core'
import type { AnyInstance } from '@hamur/ui-core'
import { createVirtualElement, isMouseBasedEvent } from './clientPoint'
import {
  createDefaultDelayGroup,
  releaseDelayGroup,
  syncDelayGroupClose,
  syncDelayGroupOpen,
} from './delayGroup'
import type { DelayGroup, DelayGroupMember } from './delayGroup'
import { Dismiss, DISMISS_CAPTURE_KEYS } from './dismiss'
import { isMouseLikePointerType, isVirtualClick } from './event'
import { FocusInteraction } from './focusInteraction'
import { connectHoverOpenChange } from './hoverInteractions'
import { getHoverIntent } from './hoverIntent'
import { getDelay } from './hoverShared'
import { connectHoverPopupPart } from './popoverRuntime'
import { bindPortalElement } from './popupFocus'
import { tooltipRuntimePreset } from './popupRuntimePresets'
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
import { safePolygon } from './safePolygon'
import { Timeout } from './timeout'
import {
  cancelTooltipPendingOpen,
  closeTooltipForSibling,
  createInitialTooltipContext,
  createInitialTooltipState,
  prepareTooltipOpenChange,
  tooltipStoreSelectors,
} from './tooltipStore'
import type { TooltipState } from './tooltipStore'
import { applyTriggerData, TriggerRegistration } from './triggerRegistration'

type State = TooltipState<unknown>
type Props = Record<string, any>

const TRIGGER_DELAY = 600
const TRIGGER_IDENTIFIER = 'data-base-ui-tooltip-trigger'
// One group for every tooltip outside a provider, as upstream's default context value.
const DEFAULT_GROUP = /* @__PURE__ */ createDefaultDelayGroup()
let count = 0

const targetOf = (event: Event): Element | null => {
  const target = getTarget(event)
  return isElement(target) ? target : null
}

interface TriggerEntry {
  props: () => Props
  disabled: () => boolean
  click: (event: Event) => void
  pointerdown: (event: Event) => void
  pointerenter: (event: Event) => void
  mouseover: (event: MouseEvent) => void
  mouseleave: () => void
  focus: FocusInteraction
  hover: Props
  group: () => DelayGroup
  wokeBy: (event: Event) => boolean
}

/**
 * Tooltip on the popup layer (01 · Popup layer, BN-479): Tooltip's store, the shared runtime's
 * open path, and dom's controllers wired to the parts' elements as they bind: `Dismiss`, the hover
 * intent with the safe polygon, `FocusInteraction`, the delay group of `Tooltip.Provider` and the
 * cursor tracking of `trackCursorAxis`.
 */
export function createTooltipRuntime(kernel: PopupKernel) {
  const options = () => kernel.options
  const flushSync = (fn: () => void) =>
    (
      (options().renderer as { flushSync?(fn: () => void): void } | undefined)?.flushSync ??
      ((f: () => void) => f())
    )(fn)
  const initial = options()
  const store = new RuntimeStore<State>(
    createInitialTooltipState(
      {
        open: Boolean(initial.defaultOpen),
        openProp: initial.open,
        activeTriggerId: initial.defaultTriggerId ?? null,
        triggerIdProp: initial.triggerId,
        mounted: !initial.disabled && Boolean(initial.open ?? initial.defaultOpen),
        disabled: Boolean(initial.disabled),
        trackCursorAxis: initial.trackCursorAxis ?? 'none',
        disableHoverablePopup: Boolean(initial.disableHoverablePopup),
      },
      `base-ui-tooltip-${(count += 1)}`,
    ),
    createInitialTooltipContext<any>(),
    tooltipStoreSelectors,
    { prepareOpenChange: (open, details) => prepareTooltipOpenChange(open, details) },
    flushSync,
  )
  const disabled = () => store.state.disabled
  const opened = () => !disabled() && (store.select('open') as boolean)
  const base = createPopupRuntime(kernel, {
    store,
    preset: tooltipRuntimePreset,
    isOpen: opened,
    syncOptions: (o) => ({
      disabled: Boolean(o.disabled),
      trackCursorAxis: o.trackCursorAxis ?? 'none',
      disableHoverablePopup: Boolean(o.disableHoverablePopup),
    }),
  })
  const positioner = createPopupPositioner(base)
  const { effects, tree, keep } = base
  const intent = getHoverIntent(store as never, flushSync)
  const closeForSibling = () => closeTooltipForSibling(store as never)
  const cancelPendingOpen = (event: Event) =>
    cancelTooltipPendingOpen(store as never, event as MouseEvent)

  // The root's effects (`usePopupRoot`, `TooltipRoot`).
  base.addRootEffects(true)
  effects.add(
    () => [store.select('open'), disabled()],
    () => {
      if (store.select('open') && disabled()) {
        store.setOpen(false, createChangeEventDetails(REASONS.disabled))
      }
    },
  )
  // Instant while moving between triggers of a delay group, and while closing for a sibling.
  let previousInstantType: State['instantType'] | null = null
  effects.add(
    () => [
      store.state.transitionStatus,
      store.state.isInstantPhase,
      store.state.openChangeReason,
      store.state.instantType,
    ],
    () => {
      const { transitionStatus, isInstantPhase, openChangeReason, instantType } = store.state
      if (
        (transitionStatus === 'ending' && openChangeReason === REASONS.none) ||
        (transitionStatus !== 'ending' && isInstantPhase)
      ) {
        if (instantType !== 'delay') previousInstantType = instantType
        store.set('instantType', 'delay')
      } else if (previousInstantType !== null) {
        store.set('instantType', previousInstantType)
        previousInstantType = null
      }
    },
  )
  effects.add(
    () => [store.select('activeTriggerId'), opened()],
    () => {
      if (opened() && store.select('activeTriggerId') == null) store.set('payload', undefined)
    },
  )

  // `TooltipInteractions`: `useDismiss` and `useClientPoint`, while open, mounted or tracking.
  const interactive = () =>
    opened() || store.state.mounted || (!disabled() && store.state.trackCursorAxis !== 'none')
  const dismiss = new Dismiss(() => ({
    store: store as never,
    tree: tree(),
    open: store.select('open'),
    enabled: !disabled(),
    escapeKey: true,
    outsidePress: true,
    outsidePressEvent: 'sloppy',
    referencePress: () => store.select('closeOnClick'),
    bubbles: undefined,
    isVirtualClick,
  }))
  const { referenceProps, floatingProps } = connectDismiss(base, dismiss, interactive, () => [
    disabled(),
  ])
  const reactTreeProps: Props = {}
  for (const key of DISMISS_CAPTURE_KEYS) {
    reactTreeProps[key] = (event: unknown) => floatingProps[key](event)
  }

  const point = {
    initial: false,
    pointerType: undefined as string | undefined,
    reactive: 0,
    stop: null as (() => void) | null,
  }
  const tracking = () => !disabled() && store.state.trackCursorAxis !== 'none'
  const axis = () => store.state.trackCursorAxis as 'x' | 'y' | 'both'
  const setReference = (x: number | null, y: number | null, element?: Element | null) => {
    if (point.initial) return
    const openEvent = store.context.openEvent
    if (openEvent && !isMouseBasedEvent(openEvent)) return
    store.set(
      'anchorOverride',
      createVirtualElement(element ?? store.select('anchorElement'), {
        x,
        y,
        axis: axis(),
        storeContext: store.context,
        pointerType: point.pointerType,
      }) as never,
    )
  }
  const referenceEnterOrMove = (event: MouseEvent, element: Element) => {
    if (!store.select('open')) {
      setReference(event.clientX, event.clientY, element)
    } else if (!point.stop) {
      setReference(event.clientX, event.clientY, element)
      point.reactive += 1
      effects.flush()
    }
  }
  effects.add(
    () => [interactive()],
    () => {
      if (!interactive()) return undefined
      const floating = () => store.select('positionerElement') as HTMLElement | null
      const openCheck = () =>
        isMouseLikePointerType(point.pointerType) ? floating() : store.select('open')
      const stops = [
        effects.add(
          () => [
            openCheck(),
            tracking(),
            floating(),
            store.select('anchorElement'),
            point.reactive,
          ],
          () => {
            if (!tracking()) {
              store.set('anchorOverride', store.select('anchorElement'))
              return undefined
            }
            if (!openCheck()) return undefined
            const stopListener = () => {
              point.stop?.()
              point.stop = null
            }
            const openEvent = store.context.openEvent
            if (!openEvent || isMouseBasedEvent(openEvent)) {
              point.stop = addEventListener(
                getWindow(floating()),
                'mousemove',
                (event: MouseEvent) => {
                  if (!contains(floating(), getTarget(event) as Element | null)) {
                    setReference(event.clientX, event.clientY)
                  } else {
                    stopListener()
                  }
                },
              )
            } else {
              store.set('anchorOverride', store.select('anchorElement'))
            }
            return stopListener
          },
        ),
        effects.add(
          () => [tracking(), floating()],
          () => {
            if (tracking() && !floating()) point.initial = false
          },
        ),
        effects.add(
          () => [tracking(), store.select('open')],
          () => {
            if (!tracking() && store.select('open')) point.initial = true
          },
        ),
      ]
      return () => {
        for (const stop of stops.reverse()) stop()
        store.set('anchorOverride', null)
      }
    },
  )
  /** Whether the root's trigger props (dismissal, cursor tracking) apply to a trigger. */
  const applied = (id: string | undefined) =>
    interactive() &&
    (store.select('isMountedByTrigger', id) || store.state.trackCursorAxis !== 'none')

  // Triggers.
  const triggers = new WeakMap<Element, TriggerEntry>()
  // One pass for all of a trigger's effects: a pass reads every effect of the tooltip's triggers.
  function bindTrigger(element: HTMLElement, part: PopupPart) {
    let release!: () => void
    effects.hold(() => (release = connectTrigger(element, part)))
    return release
  }
  function connectTrigger(element: HTMLElement, part: PopupPart) {
    base.connect()
    const props = () => part.props
    const id = () => props().key as string | undefined
    const triggerDisabled = () => Boolean(props().disabled) || disabled()
    const closeOnClick = () => Boolean(props().closeOnClick ?? true)
    const closeDelay = () => (props().closeDelay as number | undefined) ?? 0
    const data = () => ({
      payload: props().payload,
      closeOnClick: closeOnClick(),
      closeDelay: closeDelay(),
    })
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

    // `useDelayGroup`, with the nearest provider's group.
    const provider = () => props().provider as AnyInstance | null | undefined
    const group = () => (provider()?.api as DelayGroup | undefined) ?? DEFAULT_GROUP
    const popupId = () => store.state.defaultPopupId
    const openedByThis = () => store.select('isOpenedByTrigger', id()) as boolean
    const openRef = { current: openedByThis() }
    const member: DelayGroupMember = {
      closeForSibling,
      setIsInstantPhase: (next) => {
        store.set('isInstantPhase', next)
      },
    }
    add(
      () => [openedByThis()],
      () => {
        openRef.current = openedByThis()
      },
    )
    add(
      () => [openedByThis(), popupId(), group()],
      () =>
        syncDelayGroupClose(group(), {
          open: openedByThis(),
          id: popupId(),
          isOpen: () => store.select('open'),
          openRef,
          member,
        }),
    )
    add(
      () => [openedByThis(), popupId(), group()],
      () => syncDelayGroupOpen(group(), { open: openedByThis(), id: popupId(), member }),
    )
    add(
      () => [group(), popupId()],
      () => {
        const current = group()
        const popup = popupId()
        return () => releaseDelayGroup(current, popup, openRef)
      },
    )
    const openDelay = () => {
      if (group().hasProvider && group().currentIdRef.current != null) return 0
      const providerDelay = provider()?.options.delay as number | undefined
      return (props().delay as number | undefined) ?? providerDelay ?? TRIGGER_DELAY
    }

    // `useHoverTriggerInteraction` with `move: false`; the trigger's `mouseenter` and
    // `mouseleave` reach it through the slot, so an asleep tooltip opens on its first hover.
    const nested = { hovered: false, pointerType: undefined as string | undefined }
    const nestedOpen = new Timeout()
    const polygon = safePolygon()
    const handleClose = () =>
      !store.state.disableHoverablePopup && store.state.trackCursorAxis !== 'both' ? polygon : null
    const isHoverCloseActive = { current: false }
    const hover = {
      delay: {
        get current() {
          return () =>
            props().closeDelay == null && group().hasProvider
              ? { close: getDelay(group().delayRef.current, 'close') }
              : { close: closeDelay() }
        },
      },
      restMs: {
        get current() {
          return openDelay
        },
      },
      handleClose: {
        get current() {
          return handleClose()
        },
      },
      enabled: {
        get current() {
          return !triggerDisabled()
        },
      },
      isHoverCloseActive,
      triggerElementRef: { current: element },
      mouseOnly: true,
      get tree() {
        return tree()
      },
      shouldOpen: () => !nested.hovered && !triggerDisabled(),
    }
    add(
      () => [!triggerDisabled(), store.select('isTriggerActive', id()), handleClose()],
      () => {
        if (store.select('isTriggerActive', id())) {
          intent.handleCloseOptions = handleClose()?.__options
        }
        if (triggerDisabled()) return undefined
        return connectHoverOpenChange(store.context.events, intent, isHoverCloseActive)
      },
    )
    cleanups.push(() => {
      intent.cancelPendingOpen()
      intent.stopSafePolygon()
    })
    // A native listener, as upstream's: the hover open it makes commits while the event is
    // dispatched, outside the slot's batch. The slot handles the event that woke the tooltip.
    const wokeBy = wakeClaim()
    cleanups.push(
      addEventListener(element, 'mouseenter', (event: MouseEvent) => {
        if (!triggerDisabled()) intent.onTriggerMouseEnter(event, hover as never)
      }),
    )

    // `useFocus`.
    const focus = new FocusInteraction(() => ({
      store,
      delay: undefined,
      focusElement: () => part.focusElement?.() ?? null,
    }))
    add(
      () => [!triggerDisabled()],
      () => (triggerDisabled() ? undefined : focus.connectWindow()),
    )
    add(
      () => [!triggerDisabled()],
      () => (triggerDisabled() ? undefined : focus.connectOpenChange()),
    )

    const isNestedTarget = (target: Element | null) => {
      if (!target) return false
      const nearest = closest(target, `[${TRIGGER_IDENTIFIER}]`)
      return nearest !== null && nearest !== element && contains(element, nearest)
    }
    const entry: TriggerEntry = {
      props,
      disabled: triggerDisabled,
      focus,
      hover,
      group,
      wokeBy,
      pointerenter(event) {
        nested.pointerType = (event as PointerEvent).pointerType
      },
      pointerdown(event) {
        nested.pointerType = (event as PointerEvent).pointerType
        store.set('closeOnClick', closeOnClick())
        if (closeOnClick() && !store.select('open')) cancelPendingOpen(event)
      },
      click(event) {
        if (closeOnClick() && !store.select('open')) cancelPendingOpen(event)
      },
      mouseleave() {
        nested.hovered = false
        nestedOpen.clear()
        nested.pointerType = undefined
      },
      mouseover(event) {
        const was = nested.hovered
        const target = targetOf(event)
        const hovered = isNestedTarget(target)
        nested.hovered = hovered
        if (hovered) {
          intent.cancelPendingOpen()
          nestedOpen.clear()
        }
        const inside = target && contains(element, target)
        // Only a hover-opened parent closes: a focus or press open stays with its interaction.
        if (
          hovered &&
          store.select('open') &&
          store.select('lastOpenChangeReason') === REASONS.triggerHover
        ) {
          store.setOpen(false, createChangeEventDetails(REASONS.triggerHover, event))
          return
        }
        if (
          was &&
          !hovered &&
          inside &&
          !triggerDisabled() &&
          !store.select('open') &&
          isMouseLikePointerType(nested.pointerType)
        ) {
          const open = () => {
            if (!nested.hovered && !triggerDisabled() && !store.select('open')) {
              store.setOpen(true, createChangeEventDetails(REASONS.triggerHover, event, element))
            }
          }
          // With `move: false` the hover intent hears only the trigger's enter and leave, so
          // leaving a nested trigger for the parent's area reopens here.
          const delay = openDelay()
          if (delay === 0) {
            nestedOpen.clear()
            open()
          } else {
            nestedOpen.start(delay, open)
          }
        }
      },
    }
    triggers.set(element, entry)
    // Native, as upstream's: an asleep tooltip has no pending open to cancel, and a nested
    // trigger's hover does not wake the tooltips around it.
    cleanups.push(addEventListener(element, 'mouseover', entry.mouseover))
    const stopProps = part.watchProps?.(effects.flush)
    return () => {
      stopProps?.()
      triggers.delete(element)
      nestedOpen.clear()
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
    const enabled = !entry.disabled()
    const root = applied(props.key) && enabled
    const track = root && tracking()
    switch (type) {
      case 'pointerdown':
        entry.pointerdown(event)
        if (root) referenceProps.onPointerDown(synthetic)
        if (track) point.pointerType = (event as PointerEvent).pointerType
        if (enabled) intent.pointerType = (event as PointerEvent).pointerType
        if (track) effects.flush()
        break
      case 'pointerenter':
        entry.pointerenter(event)
        if (enabled) intent.pointerType = (event as PointerEvent).pointerType
        if (track) {
          point.pointerType = (event as PointerEvent).pointerType
          effects.flush()
        }
        break
      case 'mouseenter':
        if (enabled && woken) {
          intent.onTriggerMouseEnter(event as MouseEvent, entry.hover as never)
        }
        if (track) referenceEnterOrMove(event as MouseEvent, element)
        break
      case 'mouseleave':
        entry.mouseleave()
        if (enabled) entry.focus.referenceProps.onMouseLeave()
        if (enabled) intent.onTriggerMouseLeave(event as MouseEvent, entry.hover as never)
        break
      case 'mousemove':
        if (track) referenceEnterOrMove(event as MouseEvent, element)
        if (enabled) {
          intent.onTriggerMouseMove(synthetic, {
            restMs: entry.hover.restMs,
            mouseOnly: true,
            shouldOpen: entry.hover.shouldOpen,
          })
        }
        break
      case 'focus': {
        const target = targetOf(event)
        const nearest = target && closest(target, `[${TRIGGER_IDENTIFIER}]`)
        if (nearest && nearest !== element && contains(element, nearest)) break
        if (enabled) entry.focus.referenceProps.onFocus(synthetic)
        break
      }
      case 'blur':
        if (enabled) entry.focus.referenceProps.onBlur(synthetic)
        break
      case 'keydown':
        if (root) referenceProps.onKeyDown(synthetic)
        break
      case 'click':
        entry.click(event)
        if (root) referenceProps.onClick(synthetic)
        break
      default:
    }
  }

  // The enclosing popup's floating node, which the hover popup interaction reads.
  let parent: PopupPart | null = null
  function bindPositioner(element: HTMLElement, part: PopupPart) {
    parent = part
    const release = positioner.bindPositioner(element, part, {
      defaults: { side: 'top' },
    })
    return () => {
      release()
      if (parent === part) parent = null
    }
  }

  // Popup: `useHoverPopupInteraction`.
  function bindPopup(element: HTMLElement) {
    // A popup that mounts ends the hover opens still pending: an open the tooltip reached another
    // way is not announced again when the delay ends. Upstream gets this from its popup effect's
    // cleanup, which StrictMode runs on mount.
    intent.cancelPendingOpen()
    const parentId = () => (parent?.props.parentId as string | null | undefined) ?? null
    const stopHover = connectHoverPopupPart(base, intent, {
      enabled: () => !disabled(),
      closeDelay: () => store.state.closeDelay,
      parentId,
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
      point.stop?.()
    },
  }
  base.mirror()
  return api
}

export type TooltipRuntime = ReturnType<typeof createTooltipRuntime>
