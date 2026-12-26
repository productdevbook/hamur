import {
  createChangeEventDetails,
  getTourBlocker,
  getTourStartStepId,
  getTourStepIndex,
  getTourStepValue,
  REASONS,
} from '@hamur/ui-core'
import type { TourStepChangeReason } from '@hamur/ui-core'
import { isElement, isHTMLElement } from '@floating-ui/utils/dom'
import {
  INITIAL_TOUR_VIEW_STATE,
  TourController,
  getTourTargetRoot,
  resolveTourInitialFocus,
} from '../tour'
import type { DomTourStep, TourControllerParams, TourInitialFocus, TourViewState } from '../tour'
import { createAnimationsFinished } from './animations'
import { Dismiss, DISMISS_CAPTURE_KEYS } from './dismiss'
import { isVirtualClick } from './event'
import { popoverRuntimePreset } from './popupRuntimePresets'
import {
  createInitialPopoverContext,
  createInitialPopoverState,
  popoverStoreSelectors,
  preparePopoverOpenChange,
  preparePopoverUnmount,
} from './popoverStore'
import type { PopoverState } from './popoverStore'
import { getPopoverOutsidePressEvent } from './popoverInteractions'
import { createFocusLayer } from './popupFocus'
import { createClickTriggers } from './popupTrigger'
import { connectDismiss, createPopupRuntime, popupEvent, RuntimeStore } from './popupRuntime'
import type { Cleanup, PopupKernel, PopupPart, PopupRenderer } from './popupRuntime'
import { createPopupPositioner } from './popupPositioner'
import { TriggerSwitchTransition } from './triggerSwitchTransition'

type Props = Record<string, any>

export type TourState = PopoverState<undefined> &
  TourViewState & {
    steps: readonly DomTourStep[]
    /** The uncontrolled step. */
    stepState: string | null
    /** The controlled `step`; `undefined` when uncontrolled. */
    stepProp: string | undefined
    describeTarget: boolean
    keyboardNavigation: boolean
    disableTargetInteraction: boolean
  }

const tourStoreSelectors = {
  ...popoverStoreSelectors,
  requestedStepId: (state: TourState) =>
    state.stepProp !== undefined ? state.stepProp : state.stepState,
  shownStep: (state: TourState) =>
    state.shownStepId == null
      ? undefined
      : state.steps.find((step) => step.id === state.shownStepId),
  // The popup is positioned against the shown step's target, never the Trigger.
  anchor: (state: TourState) => (state.centered ? null : state.target),
}

const NOOP_FLUSH: PopupRenderer = { flushSync: (fn) => fn() }
const resolveNode = (given: unknown): Node | null => {
  const container = typeof given === 'function' ? given() : given
  const node =
    container && typeof container === 'object' && 'current' in container
      ? (container as { current: unknown }).current
      : container
  return node && typeof (node as Node).getRootNode === 'function' ? (node as Node) : null
}

/**
 * Tour on the popup layer (`docs/design/log/as-built/536-core.md`): the popover's store, open
 * path, dismissal, focus layer and anchored positioner, with the step model of `TourController`.
 * The positioner is anchored to the shown step's target and centered without one; the internal
 * pointer blocker is an element the runtime puts first in the Portal; the arrow keys, the target's
 * resize and scroll and the hole's measuring are the controller's listeners.
 */
export function createTourRuntime(kernel: PopupKernel) {
  const options = () => kernel.options
  const renderer = () => (options().renderer as PopupRenderer | undefined) ?? NOOP_FLUSH
  const flushSync = (fn: () => void) => renderer().flushSync(fn)
  const initiallyOpen = Boolean(options().open ?? options().defaultOpen)
  const woken = initiallyOpen && !(kernel.instance.state as { open?: boolean }).open
  const steps = () => (options().steps ?? []) as readonly DomTourStep[]
  const context = Object.assign(createInitialPopoverContext<any>(), {
    triggerSteps: new WeakMap<Element, string | undefined>(),
    pendingStartStep: undefined as string | undefined,
    openPrepared: false,
  })
  let beforeOpen: (details: any) => void = () => {}

  class TourStore extends RuntimeStore<TourState> {
    constructor() {
      super(
        {
          ...createInitialPopoverState<undefined>({
            open: Boolean(options().defaultOpen),
            openProp: options().open,
            modal: options().modal,
            mounted: initiallyOpen,
            transitionStatus: woken ? 'starting' : undefined,
          }),
          ...INITIAL_TOUR_VIEW_STATE,
          steps: steps(),
          stepState: getTourStartStepId(steps(), { defaultStep: options().defaultStep }),
          stepProp: options().step,
          focusManagerModal: options().modal !== false,
          describeTarget: options().describeTarget,
          keyboardNavigation: options().keyboardNavigation,
          disableTargetInteraction: options().disableTargetInteraction,
        } as TourState,
        context,
        tourStoreSelectors as never,
        {
          prepareOpenChange: (open, details) =>
            preparePopoverOpenChange({ context }, open, details) as Partial<TourState>,
          prepareUnmount: () => {
            local.resetView = true
            renderer().defer?.(resetView)
            return preparePopoverUnmount({ context }) as never
          },
        },
        flushSync,
      )
      const setOpen = this.setOpen
      this.setOpen = (open, details) => {
        if (open && !this.select('open')) beforeOpen(details)
        setOpen(open, details)
      }
    }
  }
  const local = {
    resetView: false,
    titles: 0,
    blocker: null as HTMLElement | null,
    description: null as Element | null,
    popup: null as PopupPart | null,
    stepFocus: false,
  }
  const store = new TourStore()
  // The view outlives the unmount until the renderer committed it: the function child sees the
  // closing render with its step, then `null`.
  function resetView() {
    if (!local.resetView) return
    local.resetView = false
    if (!store.state.mounted) store.update(INITIAL_TOUR_VIEW_STATE as Partial<TourState>)
  }
  let focus: ReturnType<typeof createFocusLayer> | undefined
  const base = createPopupRuntime(kernel, {
    store,
    preset: popoverRuntimePreset,
    syncOptions: (o) =>
      ({
        modal: o.modal,
        focusManagerModal: o.modal !== false,
        steps: (o.steps ?? []) as readonly DomTourStep[],
        stepProp: o.step,
        describeTarget: o.describeTarget,
        keyboardNavigation: o.keyboardNavigation,
        disableTargetInteraction: o.disableTargetInteraction,
      }) as Partial<TourState>,
    mirror: () => {
      const s = store.state
      kernel.set('guards', focus?.guards() ?? false)
      kernel.set('shownStepId', s.shownStepId)
      kernel.set('resolving', s.resolving)
      kernel.set('centered', s.centered)
      kernel.set('hole', s.hole)
      kernel.set('viewport', s.viewport)
      kernel.set('stepDirection', s.direction)
      kernel.set('moved', s.instant)
      kernel.set('titles', local.titles)
    },
  })
  const positioner = createPopupPositioner(base)
  const { effects, tree, keep } = base
  focus = createFocusLayer(base)
  const layer = focus

  base.addRootEffects(false)
  effects.add(
    () => [store.select('open')],
    () => {
      if (!store.select('open') && store.state.openMethod !== null) store.set('openMethod', null)
    },
  )

  // `useDismiss`, rendered while open, mounted or with a handle.
  const dismiss = new Dismiss(() => ({
    store: store as never,
    tree: tree(),
    open: store.select('open'),
    enabled: true,
    escapeKey: true,
    outsidePress: !options().disablePointerDismissal,
    outsidePressEvent: getPopoverOutsidePressEvent(store.state.modal),
    referencePress: () => false,
    bubbles: undefined,
    isVirtualClick,
  }))
  const interactive = () => store.select('open') || store.state.mounted || options().handle != null
  const { referenceProps, floatingProps } = connectDismiss(base, dismiss, interactive)
  const reactTreeProps: Props = {}
  for (const key of DISMISS_CAPTURE_KEYS) {
    reactTreeProps[key] = (event: unknown) => floatingProps[key](event)
  }

  // The step model.
  const targetRoot = () => {
    const node = resolveNode(kernel.instance.part('portal' as never).props?.container)
    return getTourTargetRoot(node, null)
  }
  const getParams = (): TourControllerParams => {
    const s = store.state
    const o = options()
    return {
      steps: s.steps,
      open: store.select('open'),
      mounted: s.mounted,
      requestedStepId: store.select('requestedStepId'),
      controlled: s.stepProp !== undefined,
      defaultStep: o.defaultStep,
      targetRoot: targetRoot(),
      targetTimeout: o.targetTimeout,
      missingTarget: o.missingTarget,
      spotlightPadding: o.spotlightPadding,
      spotlightRadius: o.spotlightRadius,
      keyboardNavigation: o.keyboardNavigation,
      describeTarget: o.describeTarget,
      modal: o.modal,
      direction: renderer().rtl ? 'rtl' : 'ltr',
      descriptionId: s.descriptionElementId,
      popupElement: s.popupElement,
      positionerElement: s.positionerElement,
      triggerElement: s.activeTriggerElement,
      insideElements: store.context.insideElements,
      view: s,
      setView: (changes) => store.update(changes as Partial<TourState>),
      setStep: (id) => store.set('stepState', id),
      onStepChange: (id, details) => o.onStepChange?.(id, details),
      setOpen: (open, details) => store.setOpen(open, details),
    }
  }
  const controller = new TourController(getParams)
  const hydrated = () => Boolean((kernel.instance.state as { hydrated?: boolean }).hydrated)
  const stopHydrated = kernel.instance.watch((tracker) => {
    if ((kernel.instance.view(tracker).state as { hydrated?: boolean }).hydrated) effects.flush()
  })
  beforeOpen = (details) => {
    const requested =
      context.pendingStartStep ??
      (details.trigger ? context.triggerSteps.get(details.trigger) : undefined)
    context.pendingStartStep = undefined
    context.openPrepared = true
    const reason: TourStepChangeReason =
      details.reason === REASONS.triggerPress || details.reason === REASONS.imperativeAction
        ? details.reason
        : REASONS.none
    controller.prepareOpen(requested, reason, details.event, details.trigger)
  }
  effects.add(
    () => [store.select('open')],
    () => {
      if (!store.select('open')) {
        context.openPrepared = false
      } else if (!context.openPrepared) {
        context.openPrepared = true
        controller.prepareOpen(undefined, REASONS.none)
      }
    },
  )
  effects.add(
    () => [store.state.steps],
    () => controller.syncSteps(),
  )
  effects.add(
    () => {
      const s = store.state
      return [
        hydrated(),
        store.select('open'),
        s.mounted,
        s.steps,
        store.select('requestedStepId'),
        s.shownStepId,
        s.resolving,
        s.target,
        s.spotlightElement,
        s.popupElement,
        s.positionerElement,
        s.descriptionElementId,
        s.describeTarget,
        s.keyboardNavigation,
      ]
    },
    () => {
      if (hydrated()) controller.sync()
    },
  )

  const resolveFocus = (openType: string, popupFocus: unknown) => {
    const shown = store.select('shownStep') as DomTourStep | undefined
    return resolveTourInitialFocus(
      shown?.initialFocus as TourInitialFocus | undefined,
      popupFocus as TourInitialFocus | undefined,
      openType,
      { step: shown ?? null, index: getTourStepIndex(store.state.steps, shown?.id) },
      store.context.popupRef.current,
    )
  }
  const getReturnFocus = () =>
    controller.getReturnFocus(
      Array.from(store.context.triggerElements.entries(), ([, element]) => element as Element),
    )

  // Triggers: they open the tour (at their `step`); a press while open does nothing.
  const triggers = createClickTriggers(base, {
    referenceProps,
    data: () => ({}),
    click: () => ({ enabled: false }),
  })
  function bindTrigger(element: HTMLElement, part: PopupPart) {
    const release = triggers.bind(element, part, (add) => {
      add(
        () => [part.props.step],
        () => {
          context.triggerSteps.set(element, part.props.step)
          return () => context.triggerSteps.delete(element)
        },
      )
    })
    return release
  }
  function triggerEvent(type: string, event: Event, element: Element, props: Props) {
    if (props.disabled) {
      if (type === 'click' || type === 'pointerdown') event.preventDefault()
      return
    }
    triggers.event(type, event, element)
    if (type === 'click' && !store.select('open')) {
      store.setOpen(true, createChangeEventDetails(REASONS.triggerPress, event, element))
    }
  }

  // Portal: the focus layer and the internal pointer blocker, first in the Portal.
  function bindPortal(element: HTMLElement, part: PopupPart) {
    const release = layer.bindPortal(element, part)
    const blocker = () =>
      getTourBlocker({
        modal: store.state.modal,
        disableTargetInteraction: store.state.disableTargetInteraction,
        hole: store.state.hole,
        viewport: store.state.viewport,
      })
    const stop = effects.add(
      () => [store.state.mounted && blocker().render],
      () => {
        if (!(store.state.mounted && blocker().render)) return undefined
        const node = element.ownerDocument.createElement('div')
        node.setAttribute('role', 'presentation')
        node.setAttribute('data-base-ui-inert', '')
        node.style.position = 'fixed'
        node.style.inset = '0'
        node.style.userSelect = 'none'
        node.style.setProperty('-webkit-user-select', 'none')
        element.prepend(node)
        local.blocker = node
        effects.flush()
        const stopStyle = effects.add(
          () => [blocker().clipPath, store.select('open')],
          () => {
            node.style.clipPath = blocker().clipPath ?? ''
            if (store.select('open')) node.removeAttribute('inert')
            else node.setAttribute('inert', '')
          },
        )
        return () => {
          stopStyle()
          node.remove()
          if (local.blocker === node) local.blocker = null
        }
      },
    )
    return () => {
      stop()
      release()
    }
  }

  // Positioner: anchored to the target, the shown step's placement winning over the part's.
  function bindPositioner(element: HTMLElement, part: PopupPart) {
    const placed: PopupPart = {
      get props() {
        const given = part.props
        const step = store.select('shownStep') as DomTourStep | undefined
        const merged: Props = Object.create(given)
        for (const key of ['side', 'align', 'sideOffset', 'alignOffset'] as const) {
          const value = getTourStepValue(step?.[key], given[key])
          if (value !== given[key]) Object.defineProperty(merged, key, { value })
        }
        merged.disableAnchorTracking = false
        return merged
      },
      watchProps: part.watchProps,
    }
    return positioner.bindPositioner(element, placed, {
      defaults: {
        align: 'center',
        alignOffset: 0,
        side: 'bottom',
        sideOffset: 12,
        arrowPadding: 5,
        collisionBoundary: 'clipping-ancestors',
        collisionPadding: 5,
        sticky: false,
        positionMethod: 'absolute',
      } as const as never,
      extend(add, anchored) {
        add(
          () => [store.state.shownStepId],
          () => anchored.sync(),
        )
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
          () => [store.state.target],
          () => transition.syncTrigger(isElement(store.state.target) ? store.state.target : null),
        )
      },
    })
  }

  // Popup: the focus manager, focused again on each step change once the step has rendered.
  function bindPopup(element: HTMLElement, part: PopupPart) {
    const focusPart: PopupPart = {
      get props() {
        const given = part.props
        return {
          ...given,
          initialFocus: (openType: string) => resolveFocus(openType, given.initialFocus),
        }
      },
      watchProps: part.watchProps,
    }
    const cleanups: (() => void)[] = []
    const add = (deps: () => unknown[], run: () => Cleanup) => cleanups.push(effects.add(deps, run))
    cleanups.push(
      layer.connectFocusManager(element, focusPart, {
        disabled: () => !store.state.mounted || store.state.shownStepId == null,
        modal: () => store.state.modal !== false,
        closeOnFocusOut: () => false,
        restoreFocus: () => 'popup',
        previousFocusableElement: () =>
          isHTMLElement(store.state.target) ? store.state.target : undefined,
        getInsideElements: () => Array.from(store.context.insideElements),
        returnFocus: () => getReturnFocus,
        explicitReturnFocus: () => false,
        marker: () => local.blocker,
        remark: () => store.state.target,
      }),
    )
    let previous: string | null = store.state.shownStepId
    add(
      () => [store.state.shownStepId, store.select('open')],
      () => {
        const shown = store.state.shownStepId
        const before = previous
        previous = shown
        if (store.select('open') && before != null && shown != null && before !== shown) {
          local.stepFocus = true
          renderer().defer?.(focusStep)
        }
      },
    )
    const stopProps = part.watchProps?.(effects.flush)
    const unbind = base.bindPopupElement(element)
    local.popup = part
    return () => {
      if (local.popup === part) local.popup = null
      unbind()
      stopProps?.()
      for (const cleanup of cleanups.splice(0).reverse()) cleanup()
    }
  }
  function focusStep() {
    if (!local.stepFocus) return
    local.stepFocus = false
    controller.focusStep(
      resolveFocus(store.state.openMethod ?? '', local.popup?.props.initialFocus),
    )
  }

  function bindTitle() {
    local.titles += 1
    base.mirror()
    return () => {
      local.titles -= 1
      base.mirror()
    }
  }
  function bindDescription(element: Element) {
    local.description = element
    store.set('descriptionElementId', element.id || undefined)
    return () => {
      if (local.description !== element) return
      local.description = null
      store.set('descriptionElementId', undefined)
    }
  }

  const actions = {
    start(stepId?: string) {
      if (store.select('open')) {
        if (stepId != null) controller.goTo(stepId, REASONS.imperativeAction)
        return
      }
      context.pendingStartStep = stepId
      store.setOpen(true, createChangeEventDetails(REASONS.imperativeAction))
    },
    next: () => controller.next(REASONS.imperativeAction),
    previous: () => controller.previous(REASONS.imperativeAction),
    goTo: (stepId: string) => controller.goTo(stepId, REASONS.imperativeAction),
    close: base.close,
    unmount: base.forceUnmount,
  }

  // `actionsRef`: the tour's actions, after the popup layer's own effect set its two.
  effects.add(
    () => [options().actionsRef],
    () => {
      const ref = options().actionsRef as { current: unknown } | undefined
      if (!ref) return undefined
      ref.current = actions
      return () => {
        ref.current = null
      }
    },
  )

  const api = {
    ...base.api,
    tourActions: actions,
    controller,
    reactTreeProps,
    portalGuards: layer.portalGuards,
    /** After each commit of the Root: a step change moves focus once the step has rendered. */
    commit() {
      resetView()
      focusStep()
    },
    next: (event?: Event) => controller.next(REASONS.nextPress, event),
    previous: (event?: Event) => controller.previous(REASONS.previousPress, event),
    skip: (event?: Event) =>
      store.setOpen(false, createChangeEventDetails(REASONS.skipPress, event)),
    closePress: (event?: Event) =>
      store.setOpen(false, createChangeEventDetails(REASONS.closePress, event)),
    bindTrigger,
    triggerEvent,
    bindPortal: keep(bindPortal),
    bindPositioner: keep(bindPositioner),
    bindPopup: keep(bindPopup),
    popupEvent: (type: string, event: Event) => popupEvent(floatingProps, type, event),
    bindArrow: keep(positioner.bindArrow),
    bindTitle,
    bindDescription,
    destroy() {
      stopHydrated()
      controller.dispose()
      base.destroy()
      dismiss.dispose()
    },
  }
  base.mirror()
  return api
}

export type TourRuntime = ReturnType<typeof createTourRuntime>
