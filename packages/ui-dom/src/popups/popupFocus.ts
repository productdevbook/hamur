import { createAttribute } from './createAttribute'
import { activeElement, contains } from '@hamur/ui-utils/shadowDom'
import { createChangeEventDetails, REASONS } from '@hamur/ui-core'
import { getFloatingFocusElement } from './element'
import { FocusManager, isUntrappedCombobox } from './focusManager'
import { createGuard } from './popupRuntime'
import type { Cleanup, PopupPart, PopupRuntimeBase } from './popupRuntime'
import {
  disableFocusInside,
  enableFocusInside,
  getNextTabbable,
  getPreviousTabbable,
  isOutsideEvent,
} from './tabbable'

type ElementRef = { current: HTMLElement | null }

/** What a popup's `FloatingFocusManager` reads besides the store (01 · Popup layer). */
export interface FocusLayerConfig {
  disabled(): boolean
  modal(): boolean
  closeOnFocusOut(): boolean
  /** The element the popup's tabbing returns to after the content; the trigger's guard. */
  nextFocusableElement?: ElementRef | undefined
  previousFocusableElement?: (() => HTMLElement | undefined) | undefined
  getInsideElements?: (() => Array<Element | null | undefined>) | undefined
  /** The ref the content's first guard is also written to. */
  beforeContentFocusGuardRef?: ElementRef | undefined
  /** An element whose arrival marks the outside elements again (Popover's internal backdrop). */
  marker?: (() => Element | null) | undefined
  /** A value whose change marks the outside elements again (Tour's step target). */
  remark?: (() => unknown) | undefined
  /** The `initialFocus` the popup's part leaves unset stands for (Drawer's popup). */
  initialFocus?: (() => unknown) | undefined
  /** Whether the popup leaves focus where it is on open (a combobox's input), when not the part's. */
  ignoreInitialFocus?: (() => boolean) | undefined
  /** Where focus goes when the focused element inside is removed. Default `'popup'`. */
  restoreFocus?: (() => boolean | 'popup') | undefined
  /** The `finalFocus` the popup's part leaves unset stands for (a filterable menu's input). */
  returnFocus?: (() => unknown) | undefined
  /** Whether that default counts as the author's own target (`explicitReturnFocus`). */
  explicitReturnFocus?: (() => boolean | undefined) | undefined
  /** A value whose change gives the open popup its initial focus again (a press on another trigger). */
  refocus?: (() => unknown) | undefined
  /** `FocusManagerParams.keepMovedFocus`. */
  keepMovedFocus?: boolean | undefined
  /** `FocusManagerParams.focusInNested`. */
  focusInNested?: (() => boolean) | undefined
}

/**
 * The focus side every popup shares: the portal's outside guards and focus-inside handling, and
 * the popup's `FocusManager` with its inside guards. Popover and Dialog bind their popup with it.
 */
export function createFocusLayer(base: PopupRuntimeBase) {
  const { store, effects, elements, tree, mirror } = base
  let state: {
    modal: boolean
    open: boolean
    closeOnFocusOut: boolean
    domReference: Element | null
  } | null = null
  // The renderer mounts the outside guards after the flush that turns them on; marking waits.
  let whenGuardsPlaced: (() => void) | null = null
  const outsideGuardRef = () => {
    let current: HTMLElement | null = null
    return {
      get current() {
        return current
      },
      set current(element: HTMLElement | null) {
        current = element
        if (element && whenGuardsPlaced) queueMicrotask(() => whenGuardsPlaced?.())
      },
    }
  }
  const portal = {
    beforeOutsideRef: outsideGuardRef(),
    afterOutsideRef: outsideGuardRef(),
    beforeInsideRef: { current: null as HTMLElement | null },
    afterInsideRef: { current: null as HTMLElement | null },
    get portalNode() {
      return elements.portal
    },
  }

  // What had focus as the popup opened, before its content could take it.
  let focusedBeforeOpen: Element | null = null
  effects.add(
    () => [store.select('open')],
    () => {
      const known =
        (store.state.activeTriggerElement as Element | null) ??
        store.context.triggerElements.entries().next().value?.[1] ??
        elements.portal
      const doc = known?.ownerDocument
      focusedBeforeOpen = store.select('open') && doc ? activeElement(doc) : null
    },
  )

  // Portal: the outside focus guards while a non-modal popup is open.
  let focusInsideDisabled = false
  function bindPortal(element: HTMLElement, part: PopupPart) {
    const release = bindPortalElement(base, element, part)
    const onFocus = (event: FocusEvent) => {
      if (event.relatedTarget && isOutsideEvent(event, element)) {
        if (event.type === 'focusin') {
          if (focusInsideDisabled) {
            enableFocusInside(element)
            focusInsideDisabled = false
          }
        } else {
          disableFocusInside(element)
          focusInsideDisabled = true
        }
      }
    }
    const stop = effects.add(
      () => [store.state.modal, state?.modal],
      () => {
        if (state?.modal) return undefined
        element.addEventListener('focusin', onFocus, true)
        element.addEventListener('focusout', onFocus, true)
        return () => {
          element.removeEventListener('focusin', onFocus, true)
          element.removeEventListener('focusout', onFocus, true)
        }
      },
    )
    const stopOpen = effects.add(
      () => [store.select('open')],
      () => {
        if (store.select('open') && focusInsideDisabled) {
          enableFocusInside(element)
          focusInsideDisabled = false
        }
      },
    )
    return () => {
      stop()
      stopOpen()
      release()
    }
  }
  const portalGuards = {
    refs: portal,
    beforeOutside(event: FocusEvent) {
      const node = elements.portal
      if (node && isOutsideEvent(event, node)) {
        portal.beforeInsideRef.current?.focus()
      } else {
        getPreviousTabbable(state?.domReference ?? null)?.focus()
      }
    },
    afterOutside(event: FocusEvent) {
      const node = elements.portal
      if (node && isOutsideEvent(event, node)) {
        portal.afterInsideRef.current?.focus()
      } else {
        getNextTabbable(state?.domReference ?? null)?.focus()
        if (state?.closeOnFocusOut) {
          store.setOpen(false, createChangeEventDetails(REASONS.focusOut, event))
        }
      }
    },
  }

  /** `FloatingFocusManager` on the popup element; returns the release. */
  function connectFocusManager(element: HTMLElement, part: PopupPart, config: FocusLayerConfig) {
    const cleanups: (() => void)[] = []
    const add = (deps: () => unknown[], run: () => Cleanup) => cleanups.push(effects.add(deps, run))
    const open = () => store.select('open') as boolean
    const domReference = () => store.select('anchorElement') as Element | null
    const floating = () => store.select('positionerElement') as HTMLElement | null
    const { disabled, modal } = config
    const initialFocus = () => part.props.initialFocus
    const ref = <T>(read: () => T) => ({
      get current() {
        return read()
      },
    })
    const manager = new FocusManager(() => ({
      store,
      tree: tree(),
      portalContext: elements.portal ? portal : null,
      disabled: disabled(),
      open: open(),
      domReference: domReference(),
      floating: floating(),
      ignoreInitialFocus:
        initialFocus() === undefined && config.ignoreInitialFocus
          ? config.ignoreInitialFocus()
          : initialFocus() === false,
      modal: modal(),
      closeOnFocusOut: config.closeOnFocusOut(),
      restoreFocus: config.restoreFocus?.() ?? 'popup',
      nextFocusableElement: config.nextFocusableElement,
      previousFocusableElement: config.previousFocusableElement?.(),
      getInsideElements: config.getInsideElements,
      initialFocusRef: ref(() => {
        if (initialFocus() !== undefined) return initialFocus()
        if (config.initialFocus) return config.initialFocus()
        return (type: string) => (type === 'touch' ? store.context.popupRef.current : true)
      }),
      returnFocusRef: ref(() => part.props.finalFocus ?? config.returnFocus?.() ?? true),
      explicitReturnFocusRef: ref(() =>
        part.props.finalFocus === undefined ? config.explicitReturnFocus?.() : undefined,
      ),
      openInteractionTypeRef: ref(() => store.state.openMethod),
      openRef: ref(open),
      // Only once the popup's content took focus first; otherwise what has focus now.
      getFocusedBeforeOpen: () =>
        contains(floating(), activeElement(element.ownerDocument)) &&
        focusedBeforeOpen?.isConnected &&
        !contains(floating(), focusedBeforeOpen)
          ? focusedBeforeOpen
          : null,
      keepMovedFocus: config.keepMovedFocus,
      focusInNested: config.focusInNested,
    }))
    const focusElement = () => getFloatingFocusElement(floating())
    const untrapped = () =>
      isUntrappedCombobox(
        domReference(),
        initialFocus() === undefined && config.ignoreInitialFocus
          ? config.ignoreInitialFocus()
          : initialFocus() === false,
      )
    add(
      () => [disabled(), modal(), untrapped(), elements.portal],
      () => {
        if (disabled() || !(modal() ? !untrapped() : true) || !(elements.portal || modal())) {
          return undefined
        }
        const doc = element.ownerDocument
        const before = createGuard(doc, (event) => manager.handleBeforeGuardFocus(event), 'inside')
        const after = createGuard(doc, (event) => manager.handleAfterGuardFocus(event), 'inside')
        element.before(before)
        element.after(after)
        manager.beforeGuardRef.current = before
        manager.afterGuardRef.current = after
        if (config.beforeContentFocusGuardRef) config.beforeContentFocusGuardRef.current = before
        portal.beforeInsideRef.current = before
        portal.afterInsideRef.current = after
        return () => {
          before.remove()
          after.remove()
          manager.beforeGuardRef.current = null
          manager.afterGuardRef.current = null
          if (portal.beforeInsideRef.current === before) portal.beforeInsideRef.current = null
          if (portal.afterInsideRef.current === after) portal.afterInsideRef.current = null
          if (config.beforeContentFocusGuardRef?.current === before) {
            config.beforeContentFocusGuardRef.current = null
          }
        }
      },
    )
    // After the commit that binds the popup, as upstream's effect re-run on the popup element
    // state: what a part's own layout effect focused counts as focus already inside.
    add(
      () => [disabled(), open(), focusElement(), config.refocus?.()],
      () => {
        let live = true
        queueMicrotask(() => {
          if (live) manager.focusInitialElement()
        })
        return () => {
          live = false
        }
      },
    )
    add(
      () => [disabled(), floating(), focusElement(), domReference()],
      () => manager.connectReturnFocus(),
    )
    add(
      () => [open(), floating()],
      () => manager.blurBeforeUnmount(),
    )
    add(
      () => [
        disabled(),
        modal(),
        open(),
        domReference(),
        elements.portal,
        config.closeOnFocusOut(),
      ],
      () => {
        if (disabled() || !elements.portal) return undefined
        state = {
          modal: modal(),
          open: open(),
          closeOnFocusOut: config.closeOnFocusOut(),
          domReference: domReference(),
        }
        mirror()
        effects.flush()
        return () => {
          state = null
          mirror()
          effects.flush()
        }
      },
    )
    add(
      () => [disabled(), focusElement()],
      () => manager.connectTabIndex(),
    )
    add(
      () => [disabled(), focusElement(), modal(), untrapped()],
      () => manager.connectTabTrap(),
    )
    add(
      () => [disabled(), floating(), domReference(), focusElement(), open(), elements.portal],
      () => manager.connectInteractionTracking(),
    )
    add(
      () => [
        disabled(),
        domReference(),
        floating(),
        focusElement(),
        modal(),
        elements.portal,
        config.closeOnFocusOut(),
      ],
      () => manager.connectFocusOut(),
    )
    // Upstream marks in an effect after `floating` arrives, a commit after the guards turn on.
    let marked: Array<Element | null> = []
    add(
      () => [
        open(),
        disabled(),
        domReference(),
        floating(),
        modal(),
        elements.portal,
        config.marker?.() ?? null,
        config.remark?.(),
        // A portal that mounts below this one after it opened stays reachable.
        elements.portal?.querySelectorAll(`[${createAttribute('portal')}]`).length ?? 0,
      ],
      () => {
        const arrived = floating() !== marked[0] || elements.portal !== marked[1]
        marked = [floating(), elements.portal]
        const guardsPending =
          state != null &&
          !state.modal &&
          open() &&
          !(portal.beforeOutsideRef.current && portal.afterOutsideRef.current)
        if (!arrived || !guardsPending) return manager.connectAriaHidden()
        let cleanup: (() => void) | undefined
        const waiter = () => {
          if (!portal.beforeOutsideRef.current || !portal.afterOutsideRef.current) return
          whenGuardsPlaced = null
          cleanup = manager.connectAriaHidden()
        }
        whenGuardsPlaced = waiter
        return () => {
          if (whenGuardsPlaced === waiter) whenGuardsPlaced = null
          cleanup?.()
        }
      },
    )
    return () => {
      for (const cleanup of cleanups.splice(0).reverse()) cleanup()
      manager.dispose()
    }
  }

  return {
    portal,
    portalGuards,
    bindPortal,
    connectFocusManager,
    /** Whether the renderer renders the portal's outside guards: a non-modal popup is open. */
    guards: () => state != null && !state.modal && Boolean(store.select('open')),
  }
}

/** The portal element and its `keepMounted`, which the positioner reads; returns the release. */
export function bindPortalElement(base: PopupRuntimeBase, element: HTMLElement, part: PopupPart) {
  const { elements, effects } = base
  elements.portal = element
  elements.keepMounted = Boolean(part.props.keepMounted)
  effects.flush()
  const stopProps = part.watchProps?.(() => {
    elements.keepMounted = Boolean(part.props.keepMounted)
    effects.flush()
  })
  return () => {
    stopProps?.()
    if (elements.portal === element) elements.portal = null
    effects.flush()
  }
}
