import { ownerDocument } from '@hamur/ui-utils/owner'
import { REASONS } from '@hamur/ui-core'
import type { Context } from '@hamur/ui-core'
import { afterAnimations } from './animations'
import { getInteractionType } from './focusScope'
import { getLayers, popLayer, pushLayer } from './layers'
import type { PopupLayer } from './layers'
import { checkPopupBehavior, popupAsleep } from './popup-presets'
import type { PopupAsleepOptions, PopupBehavior, PopupPreset } from './popup-presets'
import type {
  PopupBindOptions,
  PopupFeature,
  PopupFeatureContext,
  PopupFeatureInstance,
  PopupInteractionStore,
} from './popup-features'
import { createOpenSteps } from './popup-steps'
import type { OpenDetails, OpenPathHost, OpenStatus } from './popup-steps'
import { createPopupStoreContext } from './store'
import type { TransitionStatus } from './types'

/** What the popup reads and writes of its primitive: `popupHost(context)` builds it. */
export interface PopupHost {
  /** The open state, the controlled value winning. */
  isOpen(): boolean
  /** Runs the change (`onOpenChange`); false when canceled. */
  change(open: boolean, details: OpenDetails): boolean
  /** Writes what the parts render. */
  write(state: { mounted: boolean; transitionStatus: TransitionStatus }): void
  /** Calls `fn` with the open state now and on each change (a controlled `open`). */
  watchOpen(fn: (open: boolean) => void): () => void
  /**
   * Waits for the open or the close to settle, in place of the popup element's animations;
   * returns the cancel. A component whose unmount has its own rules (Popover's
   * `preventUnmountOnClose`) gives it.
   */
  wait?(done: () => void, opening: boolean): () => void
}

export interface PopupConfig extends Partial<PopupBehavior> {
  readonly preset: PopupPreset
  readonly host: PopupHost
  /** The component's own store, which the modules read in place of the layer's. */
  readonly store?: PopupInteractionStore | undefined
  /** The modules that run at the steps, in place of the preset's. */
  readonly features?: readonly PopupFeature[] | undefined
}

export interface Popup {
  readonly status: OpenStatus
  readonly behavior: Readonly<PopupBehavior>
  /** Opens or closes through the open path; `action` holds the open in `pending` until it settles. */
  setOpen(open: boolean, details?: OpenDetails, action?: () => Promise<unknown>): void
  /** Registers a trigger from its slot's `bind`; returns the cleanup. */
  trigger(element: HTMLElement): () => void
  /** Binds the popup element from its slot's `bind`; returns the cleanup. */
  bind(element: HTMLElement, options?: PopupBindOptions): () => void
  /** Places the popup again, reading the position getter. */
  reposition(): void
  destroy(): void
}

/** The kernel state keys the popup writes, for a primitive's `state`: mounted when it starts open. */
export const popupState = (options: PopupAsleepOptions) => ({
  mounted: !popupAsleep(options),
  transitionStatus: undefined as TransitionStatus,
})

/**
 * The `PopupHost` of a primitive with a controlled `open` and the `popupState()` keys. The open
 * state is followed through the instance's own reactivity, so a controlled `open` runs the same
 * path as a press.
 */
export function popupHost<O, S>(context: Context<O, S>): PopupHost {
  const change = context.change as (key: string, value: boolean, init: OpenDetails) => boolean
  const set = context.set as (key: string, value: unknown) => void
  const open = (state: unknown) => Boolean((state as { open?: boolean }).open)
  return {
    isOpen: () => open(context.state),
    change: (value, details) => change('open', value, details),
    write(state) {
      set('mounted', state.mounted)
      set('transitionStatus', state.transitionStatus)
    },
    watchOpen: (fn) =>
      context.instance.watch((tracker) => fn(open(context.instance.view(tracker).state))),
  }
}

let layerCount = 0

/** What the layer's own store reads of the layer, for a popup with no store of its own. */
export interface PopupLayerView {
  status(): OpenStatus
  anchor(): Element | null
  element(): HTMLElement | null
  insideElements(): Element[]
  request(open: boolean, details: OpenDetails): void
}

/** The layer's own store: a primitive on `popupHost` and Toast have none of their own. */
function layerStore(view: PopupLayerView): PopupInteractionStore {
  return {
    context: {
      ...createPopupStoreContext(),
      positioning: undefined,
      insideReactTree: false,
      openEvent: undefined as Event | undefined,
      get insideElements() {
        return view.insideElements()
      },
    },
    select(key: string) {
      switch (key) {
        case 'open':
          return view.status() === 'opening' || view.status() === 'open'
        case 'transitionStatus':
          return transitionOf(view.status())
        case 'anchorElement':
          return view.anchor()
        default:
          return view.element()
      }
    },
    setOpen: (open: boolean, details: OpenDetails) => view.request(open, details),
  } as PopupInteractionStore
}

/** The popup layer (01 · Popup layer): one open path over dom's popup modules. */
export function createPopup(config: PopupConfig): Popup {
  return popupLayer(config, layerStore)
}

/**
 * `createPopup` for a runtime that gives its own `store`: the layer's store is built only by
 * `fallback`, so a bundle without `createPopup` leaves it out.
 */
export function popupLayer(
  config: PopupConfig,
  fallback?: (view: PopupLayerView) => PopupInteractionStore,
): Popup {
  const { preset, host, store: own, features: list, ...overrides } = config
  const behavior: PopupBehavior = { ...preset, ...overrides }
  if (process.env.NODE_ENV !== 'production' && Object.keys(overrides).length) {
    checkPopupBehavior(preset.name, behavior, preset.features)
  }

  const triggers = new Map<HTMLElement, string>()
  const children = new Set<PopupLayer>()
  const current = {
    element: null as HTMLElement | null,
    options: {} as PopupBindOptions,
    trigger: null as Element | null,
    details: { reason: REASONS.none } as OpenDetails,
    interaction: null as string | null,
    shown: false,
    connected: false,
    layer: 0,
    wait: undefined as (() => void) | undefined,
    abort: undefined as AbortController | undefined,
  }

  const insideElements = () =>
    [...children].map((child) => child.element()).filter((element) => element != null)

  const anchor = () =>
    current.trigger?.isConnected ? current.trigger : (triggers.keys().next().value ?? null)

  const store =
    own ??
    fallback!({
      status: () => path.status,
      anchor,
      element: () => current.element,
      insideElements,
      request: (open, details) => path.request(open, details),
    })
  const storeContext = store.context

  const featureContext: PopupFeatureContext = {
    store,
    behavior,
    bindOptions: () => current.options,
    insideElements,
    openInteractionType: () => current.interaction,
    layer: () => current.layer,
  }
  const features: PopupFeatureInstance[] = (list ?? preset.features).map((feature) =>
    feature.setup(featureContext),
  )
  const each = <K extends keyof PopupFeatureInstance>(
    key: K,
    ...args: Parameters<NonNullable<PopupFeatureInstance[K]>>
  ) => {
    for (const feature of features) {
      ;(feature[key] as ((...a: unknown[]) => void) | undefined)?.(...args)
    }
  }

  const layer: PopupLayer = {
    element: () => current.element,
    trigger: anchor,
    escapeKey: () => behavior.escapeKey,
    escape(event) {
      path.request(false, { reason: REASONS.escapeKey, event })
      return path.status === 'closing' || path.status === 'closed'
    },
    nested(child, open) {
      if (open) {
        children.add(child)
      } else {
        children.delete(child)
      }
    },
  }
  const doc = () => ownerDocument(current.element ?? anchor())

  const connect = (fromClosed: boolean) => {
    if (!current.element || current.connected) {
      return
    }
    current.connected = true
    if (fromClosed) {
      each('open', current.element)
    }
    each('connect', current.element)
  }

  const openHost: OpenPathHost = {
    accept(open, details) {
      current.details = details
      const accepted = host.change(open, details)
      if (accepted && host.isOpen() === open) {
        storeContext.openEvent = open ? details.event : storeContext.openEvent
        current.interaction = details.event ? getInteractionType(details.event) : null
        if (open && details.trigger) {
          current.trigger = details.trigger
        }
        const change = {
          open,
          reason: details.reason,
          nativeEvent: details.event ?? new Event('base-ui'),
          nested: layer.parent != null,
          triggerElement: details.trigger,
        }
        storeContext.events.emit('openchange', change)
        each('openChange', change)
      }
      return accepted
    },
    isOpen: host.isOpen,
    show() {
      current.shown = true
      current.layer = layerCount += 1
      pushLayer(doc(), layer)
      connect(true)
    },
    resume() {
      current.shown = true
      pushLayer(doc(), layer)
      connect(false)
    },
    release() {
      current.shown = false
      current.connected = false
      each('release')
      popLayer(doc(), layer)
    },
    hide() {
      each('hide')
    },
    status(status) {
      host.write({
        mounted: status === 'opening' || status === 'open' || status === 'closing',
        transitionStatus: transitionOf(status),
      })
    },
    wait(done) {
      if (host.wait) {
        return host.wait(done, path.status === 'opening')
      }
      current.abort?.abort()
      const abort = (current.abort = new AbortController())
      const run = () => {
        current.wait = undefined
        if (current.element) {
          afterAnimations(current.element, false, done, abort.signal)
        } else {
          done()
        }
      }
      if (current.element || path.status === 'closing') {
        run()
      } else {
        current.wait = run
      }
      return () => {
        current.wait = undefined
        abort.abort()
      }
    },
  }

  const path = createOpenSteps(openHost)
  const stopWatch = host.watchOpen((open) => path.sync(open))

  return {
    get status() {
      return path.status
    },
    behavior,
    setOpen(open, details = { reason: REASONS.none }, action) {
      path.request(open, details, action)
    },
    trigger(element) {
      triggers.set(element, element.id || `trigger-${triggers.size}`)
      storeContext.triggerElements.add(triggers.get(element)!, element)
      const cleanups = features.map((feature) => feature.trigger?.(element))
      return () => {
        storeContext.triggerElements.delete(triggers.get(element)!)
        triggers.delete(element)
        for (const cleanup of cleanups.reverse()) {
          cleanup?.()
        }
      }
    },
    bind(element, options = {}) {
      current.element = element
      current.options = options
      if (current.shown) {
        connect(true)
      }
      current.wait?.()
      return () => {
        if (current.element === element) {
          current.element = null
        }
      }
    },
    reposition: () => each('reposition'),
    destroy() {
      stopWatch()
      path.destroy()
      if (current.shown && getLayers(doc()).includes(layer)) {
        popLayer(doc(), layer)
      }
      each('dispose')
    },
  }
}

function transitionOf(status: OpenStatus): TransitionStatus {
  if (status === 'opening') {
    return 'starting'
  }
  return status === 'closing' ? 'ending' : undefined
}
