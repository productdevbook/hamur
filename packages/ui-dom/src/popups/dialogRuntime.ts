import { createChangeEventDetails, REASONS } from '@hamur/ui-core'
import { contains } from '@hamur/ui-utils/shadowDom'
import { getDialogOutsidePressEvent, shouldDialogCloseOnOutsidePress } from './dialogInteractions'
import {
  createInitialDialogContext,
  createInitialDialogState,
  dialogStoreSelectors,
} from './dialogStore'
import type { DialogState } from './dialogStore'
import { Dismiss, DISMISS_CAPTURE_KEYS } from './dismiss'
import { isVirtualClick } from './event'
import { componentOf, warnBeneathTopLayer } from './popup-features'
import type { TopLayerGroup, topLayerGroup } from './popup-features'
import { dialogRuntimePreset } from './popupRuntimePresets'
import type { PopupPreset } from './popup-presets'
import { createFocusLayer } from './popupFocus'
import { connectDismiss, createPopupRuntime, popupEvent, RuntimeStore } from './popupRuntime'
import type { PopupKernel, PopupPart, PopupRenderer, RuntimeStoreHooks } from './popupRuntime'
import { createClickTriggers } from './popupTrigger'
import { SCROLL_LOCKER } from './scrollLock'

type State = DialogState<unknown>
type Props = Record<string, any>

/** Which of the dialog family a runtime is: the role, the forced options and the preset. */
export type DialogMode = 'dialog' | 'alert-dialog' | 'drawer'

/** What the renderer gives a dialog runtime: the popup layer's, and the enclosing dialog. */
export interface DialogRenderer extends PopupRenderer {
  /** The instance of the nearest enclosing Dialog, AlertDialog or Drawer root. */
  parent?: { readonly api: unknown } | null | undefined
}

interface NestedContext {
  onNestedDialogOpen?: ((dialogCount: number, drawerCount: number) => void) | undefined
}

const COMPOSITE_KEYS = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Home', 'End'])

/** A framework-free dialog store: the state and selectors of `dialogStore`. */
export class DialogStore extends RuntimeStore<State> {
  constructor(
    initialState: Partial<State> | undefined,
    defaultPopupId?: string | undefined,
    flushSync: (fn: () => void) => void = (fn) => fn(),
    hooks: RuntimeStoreHooks<State> = {},
  ) {
    super(
      createInitialDialogState(initialState, defaultPopupId),
      createInitialDialogContext<any>(),
      dialogStoreSelectors as never,
      hooks,
      flushSync,
    )
  }
}

/** What a mode that builds on Dialog adds to its runtime (Drawer, BN-482). */
export interface DialogExtension {
  /** Store keys of its own, beside the dialog's. */
  readonly state?: Record<string, unknown> | undefined
  readonly hooks?: RuntimeStoreHooks<State> | undefined
  /** Kernel keys of its own, written in the dialog's mirror batch, the first time in the constructor. */
  readonly mirror?: ((store: DialogStore) => void) | undefined
  /** The popup's `initialFocus` when the part leaves it unset. */
  readonly initialFocus?: (() => unknown) | undefined
  /**
   * The top layer a Popup without its Portal joins (`topLayerGroup`); unset, it stays in place
   * (FloatingPanel), and its bundle has none of the top-layer code.
   */
  readonly topLayer?: typeof topLayerGroup | undefined
  /** The mode's preset (AlertDialog's, Drawer's); unset, Dialog's. */
  readonly preset?: PopupPreset | undefined
}

/**
 * The nesting of dialogs (`DialogInteractions`): the counts this store's open children report,
 * and this store's own report to its parent while it is open. Returns the release.
 */
export function connectNestedDialogs(
  store: DialogStore,
  parent: NestedContext | null | undefined,
  isDrawer: boolean,
) {
  const context = store.context as NestedContext
  context.onNestedDialogOpen = (dialogCount, drawerCount) => {
    // A handle-backed root keeps listening while closed; a child opening meanwhile is not counted.
    if (!store.select('open') && !store.state.mounted) return
    store.update({ nestedOpenDialogCount: dialogCount, nestedOpenDrawerCount: drawerCount })
  }
  let reported: string | null = null
  const sync = () => {
    const open = store.select('open') as boolean
    const { mounted, nestedOpenDialogCount: dialogs, nestedOpenDrawerCount: drawers } = store.state
    if (!open && !mounted && (dialogs !== 0 || drawers !== 0)) {
      store.update({ nestedOpenDialogCount: 0, nestedOpenDrawerCount: 0 })
      return
    }
    const next = open ? `${dialogs + 1},${drawers + (isDrawer ? 1 : 0)}` : null
    if (next === reported) return
    reported = next
    if (next === null) parent?.onNestedDialogOpen?.(0, 0)
    else parent?.onNestedDialogOpen?.(dialogs + 1, drawers + (isDrawer ? 1 : 0))
  }
  sync()
  const stop = store.subscribe(sync)
  return () => {
    stop()
    if (reported !== null) parent?.onNestedDialogOpen?.(0, 0)
    reported = null
  }
}

/** The root state the mode forces or the options set. */
export const dialogRootState = (mode: DialogMode, options: Props) => {
  const alert = mode === 'alert-dialog'
  return {
    modal: alert ? true : (options.modal ?? true),
    disablePointerDismissal: alert || Boolean(options.disablePointerDismissal ?? false),
    nested: (options.renderer as DialogRenderer | undefined)?.parent != null,
    role: alert ? ('alertdialog' as const) : ('dialog' as const),
  }
}

/**
 * Dialog on the popup layer (01 · Popup layer, BN-480): the store, the open path through
 * `createPopup` with the mode's preset, the dismissal, the scroll lock, the focus layer and the
 * nesting of dialogs. AlertDialog is the `alert-dialog` mode; Drawer adds its parts on `drawer`.
 */
export function createDialogRuntime(
  kernel: PopupKernel,
  mode: DialogMode,
  extension: DialogExtension = {},
) {
  const options = () => kernel.options
  const renderer = () => (options().renderer as DialogRenderer | undefined) ?? NOOP_RENDERER
  const flushSync = (fn: () => void) => renderer().flushSync(fn)
  const initiallyOpen = Boolean(options().open ?? options().defaultOpen)
  // Woken by its `open` prop (the kernel's initial state is closed): it opens with the enter style.
  const woken = initiallyOpen && !(kernel.instance.state as { open?: boolean }).open
  const store = new DialogStore(
    {
      open: Boolean(options().defaultOpen),
      openProp: options().open,
      activeTriggerId: options().defaultTriggerId ?? null,
      triggerIdProp: options().triggerId,
      mounted: initiallyOpen,
      transitionStatus: woken ? 'starting' : undefined,
      ...dialogRootState(mode, options()),
      ...extension.state,
    },
    undefined,
    flushSync,
    extension.hooks,
  )
  let focus: ReturnType<typeof createFocusLayer> | undefined
  const base = createPopupRuntime(kernel, {
    store,
    preset: extension.preset ?? dialogRuntimePreset,
    syncOptions: (o) => dialogRootState(mode, o),
    instant: () => undefined,
    mirror: () => {
      kernel.set('guards', focus?.guards() ?? false)
      kernel.set('nested', store.state.nested)
      kernel.set('nestedDialogs', store.state.nestedOpenDialogCount)
      kernel.set('nestedDrawers', store.state.nestedOpenDrawerCount)
      extension.mirror?.(store)
    },
  })
  const { effects, tree, keep, elements } = base
  const layer = (focus = createFocusLayer(base))
  const component =
    process.env.NODE_ENV !== 'production' ? componentOf(kernel.instance.primitive.name) : ''
  const top = extension.topLayer?.(component)
  base.addRootEffects(false)

  const parentContext = () =>
    ((renderer().parent?.api as DialogRuntime | undefined)?.store.context ?? null) as NestedContext
  const interactive = () => store.select('open') || store.state.mounted || options().handle != null
  effects.add(
    () => [interactive(), parentContext()],
    () =>
      interactive() ? connectNestedDialogs(store, parentContext(), mode === 'drawer') : undefined,
  )

  // `useDismiss`, rendered while open, mounted or with a handle.
  const isTopmost = () => store.state.nestedOpenDialogCount === 0
  const dismiss = new Dismiss(() => ({
    store: store as never,
    tree: tree(),
    open: store.select('open'),
    enabled: true,
    escapeKey: isTopmost(),
    outsidePress: (event: MouseEvent | TouchEvent) =>
      shouldDialogCloseOnOutsidePress(store, event, {
        isTopmost: isTopmost(),
        disablePointerDismissal: store.state.disablePointerDismissal,
        modal: store.state.modal,
        popupElement: store.state.popupElement,
      }),
    outsidePressEvent: () => getDialogOutsidePressEvent(store, store.state.modal),
    referencePress: () => false,
    bubbles: undefined,
    isVirtualClick,
  }))
  const { referenceProps, floatingProps } = connectDismiss(base, dismiss, interactive, () => [
    isTopmost(),
  ])

  // `useScrollLock(open && modal === true, popupElement)`.
  effects.add(
    () => [store.select('open') && store.state.modal === true, store.state.popupElement],
    () =>
      store.select('open') && store.state.modal === true
        ? SCROLL_LOCKER.acquire(store.state.popupElement)
        : undefined,
  )

  /** The handlers that need the component tree's bubbling: a portaled child's press and keys. */
  const reactTreeProps: Props = {}
  for (const key of DISMISS_CAPTURE_KEYS) {
    reactTreeProps[key] = (event: unknown) => floatingProps[key](event)
  }
  reactTreeProps.onKeyDown = (event: { key: string; stopPropagation(): void }) => {
    if (COMPOSITE_KEYS.has(event.key)) event.stopPropagation()
  }

  const triggers = createClickTriggers(base, {
    referenceProps,
    data: (props) => ({ payload: props.payload }),
  })

  function triggerEvent(type: string, event: Event, element: Element, props: Props) {
    if (props.disabled) {
      if (type === 'click' || type === 'pointerdown') event.preventDefault()
      return
    }
    triggers.event(type, event, element)
  }

  // The internal backdrop of a modal dialog: first in the Portal, or in place just before the
  // placed element and in the top layer below it.
  function internalBackdrop(anchor: HTMLElement, inPlace: boolean) {
    return effects.add(
      () => [store.state.mounted && store.state.modal === true],
      () => {
        if (!(store.state.mounted && store.state.modal === true)) return undefined
        const backdrop = anchor.ownerDocument.createElement('div')
        backdrop.setAttribute('role', 'presentation')
        backdrop.setAttribute('data-base-ui-inert', '')
        backdrop.style.cssText =
          'position:fixed;inset:0;user-select:none;-webkit-user-select:none;' +
          (inPlace ? 'width:auto;height:auto;margin:0;padding:0;border:0;background:none;' : '')
        if (inPlace) anchor.before(backdrop)
        else anchor.prepend(backdrop)
        const leave = inPlace ? top?.below(backdrop, true) : undefined
        store.context.internalBackdropRef.current = backdrop
        const stopInert = effects.add(
          () => [store.select('open')],
          () => {
            if (store.select('open')) backdrop.removeAttribute('inert')
            else backdrop.setAttribute('inert', '')
          },
        )
        return () => {
          stopInert()
          leave?.()
          backdrop.remove()
          if (store.context.internalBackdropRef.current === backdrop) {
            store.context.internalBackdropRef.current = null
          }
        }
      },
    )
  }

  // Portal: the outside guards, and the internal backdrop of a modal dialog.
  function bindPortal(element: HTMLElement, part: PopupPart) {
    const release = layer.bindPortal(element, part)
    const stop = internalBackdrop(element, false)
    return () => {
      stop()
      release()
    }
  }

  // The top layer (decision 91), decided once the binds of this pass are done: a Popup with no
  // Portal bound joins it in place, the Viewport around it when there is one.
  function placeInTopLayer(popup: HTMLElement, group: TopLayerGroup) {
    let live = true
    const stops: Array<() => void> = []
    queueMicrotask(() => {
      if (!live) return
      if (elements.portal) {
        if (process.env.NODE_ENV !== 'production') {
          stops.push(
            effects.add(
              () => [store.state.mounted],
              () => {
                if (store.state.mounted) warnBeneathTopLayer(popup, component)
              },
            ),
          )
        }
        return
      }
      const viewport = store.state.viewportElement as HTMLElement | null
      const placed = viewport && contains(viewport, popup) ? viewport : popup
      stops.push(
        internalBackdrop(placed, true),
        group.place(placed),
        effects.add(
          () => [store.state.mounted],
          () => {
            group.sync(store.state.mounted)
          },
        ),
      )
    })
    return () => {
      live = false
      while (stops.length) stops.pop()!()
    }
  }

  // Popup: `FloatingFocusManager` and the open path.
  function bindPopup(element: HTMLElement, part: PopupPart) {
    const cleanups: Array<() => void> = [base.bindPopupElement(element)]
    cleanups.push(
      layer.connectFocusManager(element, part, {
        disabled: () => !store.state.mounted,
        modal: () => store.state.modal !== false,
        closeOnFocusOut: () => !store.state.disablePointerDismissal,
        // In place the trigger can be a sibling of the Popup's ancestors: never hidden.
        getInsideElements: () => [
          store.context.internalBackdropRef.current,
          top?.inPlace ? (store.select('anchorElement') as Element | null) : null,
        ],
        remark: () => !!top?.inPlace,
        initialFocus: extension.initialFocus,
      }),
    )
    if (top) cleanups.push(placeInTopLayer(element, top))
    const stopProps = part.watchProps?.(effects.flush)
    return () => {
      stopProps?.()
      for (const cleanup of cleanups.splice(0).reverse()) cleanup()
    }
  }

  function bindBackdrop(element: HTMLElement) {
    store.context.backdropRef.current = element as HTMLDivElement
    const leave = top?.below(element)
    return () => {
      leave?.()
      if (store.context.backdropRef.current === element) store.context.backdropRef.current = null
    }
  }

  function bindViewport(element: HTMLElement) {
    store.set('viewportElement', element)
    return () => {
      if (store.state.viewportElement === element) store.set('viewportElement', null)
    }
  }

  const api = {
    ...base.api,
    mode,
    reactTreeProps,
    portalGuards: layer.portalGuards,
    closePress(event: Event) {
      if (store.select('open')) {
        store.setOpen(false, createChangeEventDetails(REASONS.closePress, event))
      }
    },
    bindTrigger: (element: HTMLElement, part: PopupPart) => triggers.bind(element, part),
    triggerEvent,
    bindPortal: keep(bindPortal),
    bindPopup: keep(bindPopup),
    bindBackdrop: keep(bindBackdrop),
    bindViewport: keep(bindViewport),
    popupEvent: (type: string, event: Event) => popupEvent(floatingProps, type, event),
    /** The shared runtime and the bindings before `keep`, for a mode that extends them. */
    base,
    bindings: { bindPopup, bindBackdrop, bindViewport },
    destroy() {
      base.destroy()
      dismiss.dispose()
    },
  }
  base.mirror()
  return api
}

export type DialogRuntime = ReturnType<typeof createDialogRuntime>

const NOOP_RENDERER: DialogRenderer = { flushSync: (fn) => fn() }
