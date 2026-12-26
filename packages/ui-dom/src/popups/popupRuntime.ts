import { createChangeEventDetails, realm, REASONS } from '@hamur/ui-core'
import type { AnyInstance } from '@hamur/ui-core'
import type { ChangeInit } from '@hamur/ui-core/primitive/index'
import { createAnimationsFinished } from './animations'
import { nextOpenLayer } from './dismiss'
import type { Dismiss } from './dismiss'
import { FloatingTreeStore } from './floatingTree'
import { syncImplicitActiveTrigger } from './implicitActiveTrigger'
import { popupLayer } from './popup'
import type { PopupHost } from './popup'
import type { PopupPreset } from './popup-presets'
import { focusGuardAria } from './portalOwner'
import { getActiveCloseTrigger, PopupOpenChange, syncAnchorState } from './store'
import type { PopupStoreState } from './store'
import { Frame } from './timeout'

export type Cleanup = (() => void) | void
type Props = Record<string, any>

/** What the renderer gives a popup runtime (01 · Popup layer, As built BN-442). */
export interface PopupRenderer {
  /** Commits the renderer's pending updates synchronously (React's `flushSync`). */
  flushSync(fn: () => void): void
  /** Runs `fn` after the commit of a change made in the same task, for a renderer that renders later (Vue). */
  defer?: ((fn: () => void) => void) | undefined
  /** With `rendering`: the effects wait for the commit, whichever state change runs them. */
  holdEffects?: boolean | undefined
  /** The floating tree of the enclosing popups, when the renderer keeps one. */
  tree?: FloatingTreeStore | null | undefined
  rtl?: boolean | undefined
  /** The renderer keeps a closed popup's parts between opens and shows an unmount at once (the web's). */
  keepsParts?: boolean | undefined
}

/** A part's context as the slot hooks pass it; `watchProps` follows its props. */
export interface PopupPart {
  readonly props: Props
  watchProps?(fn: () => void): () => void
  /** For a trigger opened by the focus of another element (a Text inside a link): that element. */
  focusElement?(): Element | null
}

/** The kernel side a runtime writes: its state keys and options. */
export interface PopupKernel {
  readonly instance: AnyInstance
  readonly options: Props
  set(key: string, value: unknown): void
  /** Writes a controlled option through its `onXChange`; false when it was canceled. */
  change(key: string, value: unknown, init: ChangeInit<string, any>): boolean
}

/** What a store adds to the shared open change (`PopupOpenChange`'s hooks). */
export interface RuntimeStoreHooks<State> {
  prepareOpenChange?(open: boolean, details: any): Partial<State>
  prepareUnmount?(): Partial<State>
  isCommittedSynchronously?(details: { reason: string }): boolean
  isOpenChangeIgnored?(open: boolean, details: any): boolean
}

type AnyState = PopupStoreState<unknown> & Record<string, any>

/** A framework-free popup store: a component's state, context and selectors. */
export class RuntimeStore<State extends AnyState = AnyState, Context = any> {
  state: State
  readonly context: Context & Props
  private listeners = new Set<() => void>()
  private openChange: PopupOpenChange<State, any>

  constructor(
    state: State,
    context: Context,
    private selectors: Record<string, (state: any, ...args: any[]) => unknown>,
    hooks: RuntimeStoreHooks<State>,
    flushSync: (fn: () => void) => void,
  ) {
    this.state = state
    this.context = Object.assign(context as Context & Props, {
      positioning: undefined as any,
      insideReactTree: false,
      openEvent: undefined as Event | undefined,
    })
    this.openChange = new PopupOpenChange<State, any>(this as never, {
      isOpenChangeIgnored: (open, details) => hooks.isOpenChangeIgnored?.(open, details) ?? false,
      getCloseTrigger: () => getActiveCloseTrigger(this.state, this.context.triggerElements),
      prepareOpenChange: (open, details) => hooks.prepareOpenChange?.(open, details) ?? {},
      isCommittedSynchronously: (details) =>
        hooks.isCommittedSynchronously?.(details) ?? details.reason === REASONS.triggerHover,
      prepareUnmount: () => hooks.prepareUnmount?.() ?? {},
      flushSync,
    })
  }

  select(key: string, ...args: unknown[]): any {
    return this.selectors[key](this.state, ...args)
  }

  setState(next: State) {
    this.openChange.beforeSetState(next)
    const synced = syncAnchorState(this.state, next)
    if (synced === this.state) return
    this.state = synced
    for (const listener of Array.from(this.listeners)) listener()
  }

  update(changes: Partial<State>) {
    for (const key in changes) {
      if (!Object.is(this.state[key as keyof State], changes[key as keyof State])) {
        this.setState({ ...this.state, ...changes })
        return
      }
    }
  }

  set<K extends keyof State>(key: K, value: State[K]) {
    if (!Object.is(this.state[key], value)) this.setState({ ...this.state, [key]: value })
  }

  // A field, as upstream's store: callers take `subscribe` off the store unbound.
  subscribe = (listener: () => void) => {
    this.listeners.add(listener)
    return () => {
      this.listeners.delete(listener)
    }
  }

  /** Gives the state a new reference and notifies all subscribers. */
  notifyAll() {
    this.state = { ...this.state }
    for (const listener of Array.from(this.listeners)) listener()
  }

  setOpen = (open: boolean, details: any) => this.openChange.setOpen(open, details)
  resetOnUnmount = () => this.openChange.resetOnUnmount()
  clearPositioning = () => this.update({ anchorElement: null, anchorOverride: null } as never)
}

interface Effect {
  deps: () => unknown[]
  run: () => Cleanup
  last: unknown[] | undefined
  cleanup: Cleanup
  removed: boolean
}

export type Effects = ReturnType<typeof createEffects>

/** Effects over the store, in order, as a component's effects follow its state. */
export function createEffects(isHeld?: () => boolean) {
  const list: Effect[] = []
  let flushing = false
  let again = false
  let held = 0
  let skipped = false
  const flush = () => {
    if (held || isHeld?.()) {
      skipped = true
      return
    }
    if (flushing) {
      again = true
      return
    }
    flushing = true
    try {
      do {
        again = false
        for (const effect of Array.from(list)) {
          if (effect.removed) continue
          const next = effect.deps()
          if (effect.last && next.every((value, index) => Object.is(value, effect.last![index]))) {
            continue
          }
          effect.last = next
          const cleanup = effect.cleanup
          effect.cleanup = undefined
          cleanup?.()
          effect.cleanup = effect.run()
        }
      } while (again)
    } finally {
      flushing = false
    }
  }
  // `first`: runs before the effects already added, as a child's effect runs before its parent's.
  const add = (deps: () => unknown[], run: () => Cleanup, first = false): (() => void) => {
    const effect: Effect = { deps, run, last: undefined, cleanup: undefined, removed: false }
    if (first) list.unshift(effect)
    else list.push(effect)
    flush()
    return () => {
      effect.removed = true
      const index = list.indexOf(effect)
      if (index !== -1) list.splice(index, 1)
      const cleanup = effect.cleanup
      effect.cleanup = undefined
      cleanup?.()
    }
  }
  const dispose = () => {
    for (const effect of list.splice(0).reverse()) {
      effect.removed = true
      effect.cleanup?.()
    }
  }
  // A part leaving runs no pass of its own: the effects of the parts still bound would run on a
  // state that is half torn down (an `open` popup losing its elements).
  const hold = (fn: () => void) => {
    held += 1
    try {
      fn()
    } finally {
      held -= 1
    }
    if (!held && skipped) {
      skipped = false
      flush()
    }
  }
  /** Runs the flush a held pass skipped. */
  const release = () => {
    if (!held && skipped) {
      skipped = false
      flush()
    }
  }
  return { add, flush, dispose, hold, release }
}

const GUARD_STYLE =
  'clip-path:inset(50%);overflow:hidden;white-space:nowrap;border:0;padding:0;width:1px;' +
  'height:1px;margin:0;position:fixed;top:-1px;left:0'

/** A focus guard span, as `FocusGuard` renders it. */
export function createGuard(doc: Document, onFocus: (event: FocusEvent) => void, type?: string) {
  const span = doc.createElement('span')
  span.setAttribute('tabindex', '0')
  for (const [name, value] of Object.entries(focusGuardAria())) span.setAttribute(name, value)
  span.setAttribute('data-base-ui-focus-guard', '')
  if (type) span.setAttribute('data-type', type)
  span.style.cssText = GUARD_STYLE
  // `focusin`, as React's `onFocus`: after the portal's capture listener enables focus inside.
  span.addEventListener('focusin', onFocus)
  return span
}

/** An event whose `currentTarget` stays the part's element after the native dispatch moved on. */
export function at(event: Event, element: Element): any {
  return new Proxy(event, {
    get(target, key) {
      if (key === 'currentTarget') return element
      if (key === 'nativeEvent') return target
      const value = Reflect.get(target, key, target)
      const own = Object.getOwnPropertyDescriptor(target, key)
      // A proxy must return a frozen own property as is.
      if (own && !own.configurable && !own.writable) return value
      return typeof value === 'function' ? value.bind(target) : value
    },
    has: (target, key) => key === 'nativeEvent' || key in target,
  })
}

/**
 * Whether an event is the one that woke the instance. Its slot listener wakes the instance and
 * binds the parts during the event's own dispatch, so a native listener bound then is not called
 * for it (the DOM calls the listeners present when the dispatch reached the element): the slot
 * handles that event, the native listener every later one. The first event asked about before a
 * microtask passes is the waking one; a part bound outside an event has none.
 */
export function wakeClaim() {
  let waking: Event | null | undefined
  queueMicrotask(() => {
    waking ??= null
  })
  return (event: Event) => {
    if (waking === undefined) waking = event
    return waking === event
  }
}

const NOOP_RENDERER: PopupRenderer = { flushSync: (fn) => fn() }

export interface PopupRuntimeConfig<State extends AnyState> {
  readonly store: RuntimeStore<State>
  readonly preset: PopupPreset
  /** The open state the parts render and the transitions follow; the store's `open` by default. */
  readonly isOpen?: (() => boolean) | undefined
  /** The store keys the root's options set, read on every options change. */
  readonly syncOptions?: ((options: Props) => Partial<State>) | undefined
  /** The kernel keys the component adds to the shared ones, written in the same batch. */
  readonly mirror?: (() => void) | undefined
  /** What the parts render as `instant`. */
  readonly instant?: (() => string | undefined) | undefined
  /** The floating tree, when the runtime finds it itself (a submenu shares its menu's). */
  readonly tree?: (() => FloatingTreeStore | null | undefined) | undefined
  /** The element whose animations the transitions wait for; the popup element by default. */
  readonly animatedElement?: (() => HTMLElement | null) | undefined
}

/**
 * What every popup runtime shares (01 · Popup layer): the store's effects, the open path through
 * `createPopup` with presence and `preventUnmountOnClose`, the part bindings kept across a rebind,
 * and the kernel mirror. Popover, Tooltip, Preview Card and Dialog add their own interactions
 * beside it; the anchored ones add the positioner, arrow and viewport bindings of
 * `popupPositioner.ts`.
 */
export function createPopupRuntime<State extends AnyState>(
  kernel: PopupKernel,
  config: PopupRuntimeConfig<State>,
) {
  const { store } = config
  const options = () => kernel.options
  const renderer = () => (options().renderer as PopupRenderer | undefined) ?? NOOP_RENDERER
  const flushSync = (fn: () => void) => renderer().flushSync(fn)
  const isOpen = config.isOpen ?? (() => store.select('open') as boolean)
  const animated = config.animatedElement ?? (() => store.state.popupElement as HTMLElement | null)
  const ownTree = new FloatingTreeStore()
  const tree = () =>
    config.tree?.() ?? (renderer().tree as FloatingTreeStore | null | undefined) ?? ownTree
  const effects = createEffects(() => {
    const own = options().renderer as
      | { holdEffects?: boolean; rendering?: () => boolean }
      | undefined
    return Boolean(own?.holdEffects && own.rendering?.())
  })
  const frame = new Frame()
  const elements = {
    portal: null as HTMLElement | null,
    viewport: null as HTMLElement | null,
    nodeId: undefined as string | undefined,
    keepMounted: false,
    connected: false,
  }
  // A runtime built in a render that never commits (a server render, a discarded render) is never
  // destroyed: its initial open state and the document listeners wait for a part's element.
  const connected = new Set<() => void>()
  const connect = () => {
    if (elements.connected) return
    elements.connected = true
    for (const fn of Array.from(connected)) fn()
    effects.flush()
  }
  /** Runs `fn` once a part first binds an element; returns the cancel. */
  const whenConnected = (fn: () => void) => {
    if (elements.connected) {
      fn()
      return () => {}
    }
    connected.add(fn)
    return () => connected.delete(fn)
  }

  const mirror = () => {
    const s = store.state
    const activeId = store.select('activeTriggerId') as string | null
    kernel.instance.batch(() => {
      kernel.set('open', isOpen())
      kernel.set('mounted', s.mounted)
      kernel.set('transitionStatus', store.select('transitionStatus'))
      kernel.set('instant', config.instant ? config.instant() : store.select('instantType'))
      kernel.set('reason', s.openChangeReason)
      kernel.set('activeTrigger', activeId)
      kernel.set('soleTrigger', activeId == null && !s.openedWithoutTrigger && s.triggerCount === 1)
      kernel.set('payload', s.payload)
      config.mirror?.()
    })
  }
  store.subscribe(mirror)
  store.subscribe(effects.flush)

  // Options: the controlled props, the callbacks and the component's keys follow the root's options.
  const stopOptions = kernel.instance.watch((tracker) => {
    const o = kernel.instance.view(tracker).options as Props
    store.context.onOpenChange = (open: boolean, details: { source?: string }) =>
      options().onOpenChange?.(open, Object.assign(details, { source: realm.source || 'user' }))
    store.context.onOpenChangeComplete = (open: boolean) => options().onOpenChangeComplete?.(open)
    store.update({
      openProp: o.open,
      triggerIdProp: o.triggerId,
      ...config.syncOptions?.(o),
    } as Partial<State>)
  })

  // The open path: the popup layer's steps write `mounted` and `transitionStatus` as upstream.
  let wasMounted = Boolean(store.state.mounted)
  let pendingUnmount = false
  let closeDone: (() => void) | undefined
  const unmount = () => {
    pendingUnmount = false
    const commit = () => {
      store.update({ mounted: false, transitionStatus: undefined } as Partial<State>)
      store.resetOnUnmount()
    }
    // The parts must not leave before the store has reset what the session left in them.
    if (renderer().keepsParts) kernel.instance.batch(commit)
    else commit()
    store.context.onOpenChangeComplete?.(false)
  }
  // After the commit that mounts the popup (upstream's passive effect): the renderer's `committed`
  // or a microtask, whichever comes first.
  let openComplete = false
  // Reported once per open of the store's `open`, as upstream's popup effect keyed on it: a popup
  // that a root's `disabled` closes and reopens while `open` stays true does not report again.
  let reported = false
  const committed = () => {
    if (!openComplete) return
    openComplete = false
    if (isOpen() && !reported) {
      reported = true
      store.context.onOpenChangeComplete?.(true)
    }
  }
  effects.add(
    () => [store.select('open')],
    () => {
      if (!store.select('open')) reported = false
    },
  )
  const host: PopupHost = {
    isOpen,
    change: () => true,
    write({ mounted, transitionStatus }) {
      // The open status keeps the frame that ends `starting`: an open whose wait ends first (no
      // animation) would otherwise keep the starting style.
      if (transitionStatus !== undefined || !mounted) frame.cancel()
      if (transitionStatus === 'starting') {
        if (!wasMounted) store.update({ mounted: true, transitionStatus: 'starting' } as never)
        wasMounted = true
        if (store.state.transitionStatus !== undefined) {
          frame.request(() => store.set('transitionStatus', undefined as never))
        }
      } else if (transitionStatus === 'ending') {
        store.set('transitionStatus', 'ending' as never)
      } else if (mounted) {
        openComplete = true
        queueMicrotask(committed)
      } else if (wasMounted) {
        wasMounted = false
        unmount()
      }
    },
    watchOpen(fn) {
      let last: boolean | undefined
      const check = () => {
        const open = isOpen()
        if (open !== last) {
          last = open
          if (open) store.set('preventUnmountingOnClose', false as never)
          fn(open)
        }
      }
      const cancel = whenConnected(check)
      const stop = store.subscribe(check)
      return () => {
        cancel()
        stop()
      }
    },
    wait(done, opening) {
      if (!opening && pendingUnmount) {
        pendingUnmount = false
        done()
        return () => {}
      }
      if (!opening) closeDone = done
      const abort = new AbortController()
      const finished = createAnimationsFinished({
        getElement: animated,
        waitForStartingStyleRemoved: opening,
        flush: flushSync,
      })
      let started = false
      const start = () => {
        if (started) return
        // A reopen ends this wait; until the popup layer cancels it, it must not finish the close.
        if (!opening && (store.state.preventUnmountingOnClose || isOpen())) return
        if (!animated()) return
        started = true
        finished.run(() => {
          // `preventUnmountOnClose()` called after an `await`, while the exit animation ran.
          if (!opening && store.state.preventUnmountingOnClose) {
            started = false
            return
          }
          done()
        }, abort.signal)
      }
      const stop = store.subscribe(start)
      start()
      return () => {
        stop()
        abort.abort()
        finished.cancel()
        if (closeDone === done) closeDone = undefined
      }
    },
  }
  const popup = popupLayer({
    preset: config.preset,
    host,
    store: store as never,
    features: [],
    escapeKey: false,
  })

  const forceUnmount = () => {
    if (!store.state.mounted) return
    if (isOpen()) {
      pendingUnmount = true
      // A controlled close can already be waiting for unmount before its prop commits.
      if (store.state.preventUnmountingOnClose) return
      queueMicrotask(() => {
        pendingUnmount = false
      })
      return
    }
    if (closeDone) closeDone()
    else unmount()
  }

  /** The root's effects every popup has (`usePopupRoot`): the controlled reset, the active trigger. */
  const addRootEffects = (closeOnActiveTriggerUnmount: boolean) => {
    effects.add(
      () => [store.state.openProp],
      () => {
        if (store.state.openProp === false) store.set('open', false as never)
      },
    )
    const resolvedActiveTrigger = { current: null as string | null }
    effects.add(
      () => [
        store.select('open'),
        store.state.triggerCount,
        store.state.activeTriggerId,
        store.state.activeTriggerElement,
      ],
      () => {
        syncImplicitActiveTrigger(
          store as never,
          store.select('open'),
          resolvedActiveTrigger,
          closeOnActiveTriggerUnmount,
        )
      },
    )
  }

  // A part bound again on the same element in the same task (React's StrictMode detaches and
  // attaches a new element's ref) keeps its binding: upstream's effects see the elements a
  // commit later, so each runs once.
  const releases = new Set<() => void>()
  type Held = {
    part: PopupPart
    users: number
    watchers: Set<() => void>
    stop?: (() => void) | undefined
    release(): void
  }
  function keep<E extends Element>(bind: (element: E, part: PopupPart) => Cleanup) {
    const bound = new Map<Element, Held>()
    return (element: E, part: PopupPart) => {
      connect()
      let held = bound.get(element)
      if (!held) {
        const entry: Held = { part, users: 0, watchers: new Set(), release() {} }
        bound.set(element, entry)
        const cleanup = bind(element, {
          get props() {
            return entry.part.props
          },
          watchProps(fn) {
            entry.watchers.add(fn)
            return () => entry.watchers.delete(fn)
          },
        })
        entry.release = () => {
          releases.delete(entry.release)
          if (bound.get(element) !== entry) return
          bound.delete(element)
          effects.hold(() => {
            entry.stop?.()
            cleanup?.()
          })
        }
        releases.add(entry.release)
        held = entry
      }
      const entry = held
      entry.stop?.()
      entry.part = part
      entry.stop = part.watchProps?.(() => {
        for (const fn of Array.from(entry.watchers)) fn()
      })
      if (entry.users === 0 && entry.watchers.size)
        for (const fn of Array.from(entry.watchers)) fn()
      entry.users += 1
      return () => {
        entry.users -= 1
        // A part leaving a closed popup leaves now; one of an open popup may be bound again.
        if (!store.state.mounted) {
          if (entry.users === 0) entry.release()
          return
        }
        queueMicrotask(() => {
          if (entry.users === 0) entry.release()
        })
      }
    }
  }

  /** The popup element in the store and the open path (`popup.bind`); returns the release. */
  function bindPopupElement(element: HTMLElement) {
    store.context.popupRef.current = element
    store.set('popupElement', element as never)
    const unbind = popup.bind(element)
    return () => {
      unbind()
      if (store.context.popupRef.current === element) store.context.popupRef.current = null
      if (store.state.popupElement === element) store.set('popupElement', null as never)
    }
  }

  const close = () => store.setOpen(false, createChangeEventDetails(REASONS.imperativeAction))
  // `actionsRef`, as `useImperativeHandle` sets it: the actions while bound, `null` after.
  effects.add(
    () => [options().actionsRef],
    () => {
      const ref = options().actionsRef as { current: unknown } | undefined
      if (!ref) return undefined
      ref.current = { unmount: forceUnmount, close }
      return () => {
        ref.current = null
      }
    },
  )

  return {
    kernel,
    store,
    options,
    renderer,
    flushSync,
    tree,
    effects,
    frame,
    elements,
    connect,
    whenConnected,
    mirror,
    popup,
    keep,
    addRootEffects,
    forceUnmount,
    committed,
    close,
    bindPopupElement,
    /** The api every popup runtime gives its renderer. */
    api: {
      store,
      positioning: () => store.context.positioning,
      actions: { unmount: forceUnmount, close },
      setOpen(open: boolean, details = createChangeEventDetails(REASONS.none)) {
        store.setOpen(open, details)
      },
      close,
      committed,
    },
    destroy() {
      stopOptions()
      effects.hold(() => {
        for (const release of Array.from(releases)) release()
        effects.dispose()
      })
      frame.cancel()
      popup.destroy()
    },
  }
}

export type PopupRuntimeBase = ReturnType<typeof createPopupRuntime<any>>

/**
 * An instance destroyed and kept again in the same task (React's StrictMode, `<Activity>`) gets
 * its runtime back, with the store and the bindings its parts made meanwhile. `retire` runs on the
 * destroy and `revive` on the return, for what must end with the commit (a drawer's provider
 * report). Returns the primitive's `api`.
 */
export function retainedRuntime<
  R extends { destroy(): void; retire?: () => void; revive?: () => void },
>(
  make: (context: {
    instance: AnyInstance
    options: Props
    set(key: string, value: unknown): void
    change: PopupKernel['change']
  }) => R,
) {
  const retiring = new WeakMap<AnyInstance, R>()
  const live = new WeakMap<AnyInstance, R>()
  return (context: {
    instance: AnyInstance
    readonly source: string
    readonly options: unknown
    set(key: never, value: never): void
    change(key: never, value: never, init: never): boolean
    own(fn: () => void): void
  }) => {
    // The agent's api is the same runtime; the bridge gives its calls the agent's source.
    if (context.source === 'agent') {
      context.instance.as('user')
      return live.get(context.instance)!
    }
    const retired = retiring.get(context.instance)
    retiring.delete(context.instance)
    const runtime =
      retired ??
      make({
        instance: context.instance,
        get options() {
          return context.options as Props
        },
        set: (key, next) => context.set(key as never, next as never),
        change: (key, next, init) => context.change(key as never, next as never, init as never),
      })
    if (retired) retired.revive?.()
    live.set(context.instance, runtime)
    context.own(() => {
      runtime.retire?.()
      retiring.set(context.instance, runtime)
      queueMicrotask(() => {
        if (retiring.get(context.instance) === runtime && context.instance.destroyed) {
          retiring.delete(context.instance)
          runtime.destroy()
        }
      })
    })
    return runtime
  }
}

/** `useDismiss` on a runtime: its open change listener, and its document listeners while `active`. */
export function connectDismiss(
  base: PopupRuntimeBase,
  dismiss: Dismiss,
  active: () => boolean,
  deps: () => unknown[] = () => [],
) {
  const { store, effects, elements, tree } = base
  let layer = 0
  let layerOpen: boolean | undefined
  effects.add(
    () => [active()],
    () => {
      if (!active()) return undefined
      store.context.events.on('openchange', dismiss.handleOpenChange)
      return () => store.context.events.off('openchange', dismiss.handleOpenChange)
    },
  )
  effects.add(
    () => [
      elements.connected,
      active(),
      store.select('positionerElement'),
      store.select('open'),
      store.state.modal,
      tree(),
      ...deps(),
    ],
    () => {
      if (!elements.connected || !active()) return undefined
      const open = store.select('open') as boolean
      if (open !== layerOpen) {
        layerOpen = open
        layer = open ? nextOpenLayer() : 0
      }
      return dismiss.connect(store.select('positionerElement'), layer)
    },
  )
  return {
    referenceProps: dismiss.getReferenceProps() as Props,
    floatingProps: dismiss.getFloatingProps() as Props,
  }
}

/** The popup's own native handlers: Escape and the press marks of `Dismiss`. */
export function popupEvent(floatingProps: Props, type: string, event: Event) {
  if (type === 'keydown') floatingProps.onKeyDown(event)
  else if (type === 'pointerdown') floatingProps.onPointerDown(event)
  else if (type === 'mousedown') floatingProps.onMouseDown(event)
}
