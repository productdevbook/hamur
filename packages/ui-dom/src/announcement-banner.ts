import {
  ANNOUNCEMENT_BANNER_DEFAULTS,
  ANNOUNCEMENT_BANNER_STATUS_WARNING,
  REASONS,
  addAnnouncementBannerDismissed,
  getAnnouncementBannerCurrent,
  getAnnouncementBannerLabels,
  getAnnouncementBannerWarnings,
  isAnnouncementBannerArrival,
  isAnnouncementBannerDismissible,
  keepAnnouncementBannerDismissed,
  parseAnnouncementBannerStorage,
  resetAnnouncementBannerDismissed,
  serializeAnnouncementBannerStorage,
} from '@hamur/ui-core'
import type {
  AnnouncementBannerDismissedChangeReason,
  AnnouncementBannerItem,
  AnnouncementBannerLabels,
  AnnouncementBannerSnapshot,
} from '@hamur/ui-core'
import {
  defineOptions,
  definePrimitive,
  linked,
  opt,
  pressable,
} from '@hamur/ui-core/primitive/index'
import type {
  AnyInstance,
  ChangeInit,
  Linked,
  PartTree,
  ResolvedOptions,
} from '@hamur/ui-core/primitive/index'
import { styleToString } from '@hamur/ui-core/props'
import { addEventListener } from '@hamur/ui-utils/addEventListener'
import { ownerDocument, ownerWindow } from '@hamur/ui-utils/owner'
import { activeElement, contains, getTarget } from '@hamur/ui-utils/shadowDom'
import { visuallyHidden } from '@hamur/ui-utils/visuallyHidden'
import { warn } from '@hamur/ui-utils/warn'
import { LiveStatus } from './live-status'
import { createAnimationsFinished } from './popups/animations'
import { resolveFocusOption } from './popups/focusScope'
import { getTabbableAfter, isFocusable } from './popups/tabbable'
import { Frame, Timeout, flushStyles } from './popups/timeout'
import { readText } from './read-text'
import { createStoredValue } from './stored-value'
import type { StoredValue, StoredValueOptions } from './stored-value'

/** What `actionsRef` holds while the Root is mounted. */
export interface AnnouncementBannerActions {
  /** Dismisses a message, as its Close does. */
  dismiss(value: string): void
  /** Shows a dismissed message again, or every one without a value. */
  reset(value?: string): void
}

export type AnnouncementBannerFinalFocus =
  | HTMLElement
  | null
  | { current: HTMLElement | null }
  | (() => HTMLElement | null | undefined)

const announcementBannerOptions = /* @__PURE__ */ defineOptions({
  items: /* @__PURE__ */ opt.value<readonly AnnouncementBannerItem[]>({
    required: true,
    doc: 'The messages, each with the `value` of its Item. The one with the highest `priority` that is not\ndismissed is shown.',
  }),
  dismissed: /* @__PURE__ */ opt.value<readonly string[], AnnouncementBannerDismissedChangeReason>({
    controlled: true,
    default: [],
    reasons: [REASONS.closePress, REASONS.storage, REASONS.imperativeAction],
    doc: 'The values of the dismissed messages, oldest first.',
  }),
  storageKey: {
    .../* @__PURE__ */ opt.value<string | null>({
      default: ANNOUNCEMENT_BANNER_DEFAULTS.storageKey,
      doc: 'Keeps the dismissed values across reloads under this key while they are uncontrolled. `null` keeps\nnothing.',
    }),
    parse: (attribute: string | null) => attribute || null,
  },
  storage: /* @__PURE__ */ opt.enum(['local', 'cookie'] as const, {
    default: ANNOUNCEMENT_BANNER_DEFAULTS.storage,
    doc: 'Where `storageKey` keeps them: `localStorage`, applied before the first paint, or a cookie that a\nserver reads with `readAnnouncementBannerStorage` and passes as `defaultDismissed`.',
  }),
  finalFocus: /* @__PURE__ */ opt.value<AnnouncementBannerFinalFocus | undefined>({
    doc: 'The element focused when the last message is dismissed while it holds focus. By default the\nelement focus came from, or the next one after the banner.',
  }),
  labels: /* @__PURE__ */ opt.value<Partial<AnnouncementBannerLabels>>({
    doc: 'The texts: `region` ("Announcements"), the name of the Region, and `close` ("Dismiss\nannouncement"), the name of the Close.',
  }),
  actionsRef: /* @__PURE__ */ opt.value<{ current: AnnouncementBannerActions | null } | undefined>({
    doc: 'A ref to imperative actions: `dismiss` and `reset`.',
  }),
})

export type AnnouncementBannerOptions = ResolvedOptions<typeof announcementBannerOptions>

export interface AnnouncementBannerView {
  readonly dismissed: readonly string[]
  /** Where the client reads them first: the options the Root was made with. */
  readonly persist: StoredValueOptions
  /** The values that have an Item in the page, `null` before the first settling. */
  readonly rendered: ReadonlySet<string> | null
  /** The message that holds focus. */
  readonly held: string | null
  /** The messages that entered and have not left yet, `null` before the first settling. */
  readonly shown: readonly string[] | null
}

const on = (flag: unknown) => (flag ? '' : undefined)

const currentOf = (state: AnnouncementBannerView, options: AnnouncementBannerOptions) =>
  getAnnouncementBannerCurrent({
    // A web element is upgraded before a script sets its `items` property.
    items: options.items ?? [],
    dismissed: state.dismissed,
    rendered: state.rendered,
    held: state.held,
  })

const isRegionHidden = (state: AnnouncementBannerView, options: AnnouncementBannerOptions) =>
  !!options.items && currentOf(state, options) === null && !state.shown?.length

const itemOf = (
  value: string,
  state: AnnouncementBannerView,
  options: AnnouncementBannerOptions,
) => {
  const current = value === currentOf(state, options)
  const entered = state.shown?.includes(value) ?? current
  return {
    current,
    // Without `items` yet, the markup's own `hidden` stands.
    hidden: !!options.items && !current && !entered,
    starting: current && !entered,
    ending: !current && entered,
  }
}

export interface AnnouncementBannerApi {
  /** After a commit of the renderer. */
  commit(): void
  attachRoot(element: Element): () => void
  attachRegion(element: HTMLElement): () => void
  attachStatus(element: HTMLElement): () => void
  /** An Item's element under its value; returns its removal. */
  registerItem(value: string, element: HTMLElement): () => void
  /** A Close, which is left out of what the Status says. */
  registerClose(element: Element): () => void
  dismiss(
    value: string,
    reason: AnnouncementBannerDismissedChangeReason,
    event?: Event,
    trigger?: Element,
  ): void
}

/** While `dismissed` is controlled nothing is kept. */
const persistOf = (options: AnnouncementBannerOptions): StoredValueOptions => ({
  storageKey: options.dismissed === undefined ? options.storageKey : null,
  storage: options.storage,
})

const storedOf = (win: Window, persist: StoredValueOptions) =>
  createStoredValue<readonly string[]>(win, persist, parseAnnouncementBannerStorage)

/** The text of a message, which may still be hidden itself while it enters. */
function getText(item: HTMLElement, closes: ReadonlySet<Element>) {
  const isVisible = ownerWindow(item).getComputedStyle(item).visibility === 'visible'
  return readText(
    item.childNodes,
    (element, { visibility }) => closes.has(element) || (isVisible && visibility !== 'visible'),
  )
}

function createAnnouncementBannerApi(context: {
  instance: AnyInstance
  state: object
  options: object
  set(key: string, value: unknown): void
  change(key: string, value: unknown, init: ChangeInit<string, unknown>): boolean
}): AnnouncementBannerApi {
  const { instance } = context
  const state = context.state as AnnouncementBannerView
  const options = context.options as AnnouncementBannerOptions
  const set = (
    key: Exclude<keyof AnnouncementBannerView, 'dismissed' | 'persist'>,
    value: unknown,
  ) => context.set(key, value)
  const elements = new Map<string, HTMLElement>()
  const closes = new Set<Element>()
  const known = new Set<string>()
  const exits = new Map<string, () => void>()
  const status = new LiveStatus()
  const enter = new Frame()
  const left = new Timeout()
  const checks = new Timeout()
  let root: Element | null = null
  let region: HTMLElement | null = null
  let hasStatus = false
  let { persist } = state
  let stored: StoredValue<readonly string[]> | null = null
  let disconnect = () => {}
  let isKept = true
  let before: AnnouncementBannerSnapshot | null = null
  let origin: HTMLElement | null = null
  let isPlanned = false
  let isReleased = false

  const snapshot = (): AnnouncementBannerSnapshot => ({
    current: currentOf(state, options),
    values: options.items.map((item) => item.value),
    dismissed: state.dismissed,
  })
  const isShown = (value: string) => state.shown?.includes(value) ?? false
  const hide = (value: string) => {
    exits.get(value)?.()
    exits.delete(value)
    if (isShown(value)) {
      set(
        'shown',
        state.shown!.filter((each) => each !== value),
      )
    }
  }

  /** The ids as storage has them: another tab's may be there before its event is. */
  const getLatest = () => (isKept && stored?.read()) || state.dismissed

  const receive = (ids: readonly string[] | null, event?: Event) => {
    const { defaultDismissed } = options as { defaultDismissed?: readonly string[] }
    isKept = true
    instance.batch(() => change(ids ?? defaultDismissed ?? [], REASONS.storage, event))
  }

  const connect = () => {
    disconnect()
    const next = storedOf(ownerWindow(root), persist)
    stored = next
    // An event that was delayed holds an older list than storage does.
    disconnect = next.watch((ids, event) =>
      receive(event.type === 'storage' ? next.read() : ids, event),
    )
  }

  const followStorage = () => {
    const next = persistOf(options)
    if (next.storageKey === persist.storageKey && next.storage === persist.storage) return
    persist = next
    connect()
    receive(stored!.read())
  }

  const showRegion = () => region?.toggleAttribute('hidden', isRegionHidden(state, options))

  const getFinalFocus = () => {
    const given = resolveFocusOption(options.finalFocus as never, '')
    if (typeof given === 'object' && isFocusable(given)) return given
    return isFocusable(origin) ? origin : getTabbableAfter(root!)
  }

  /** Before the message that holds focus is hidden; tells whether the next one has it now. */
  const moveFocus = (current: string | null) => {
    const next = current === null ? undefined : elements.get(current)
    if (!next) {
      set('held', null)
      getFinalFocus()?.focus()
      return false
    }
    // The renderer may show it only after this: it is shown here as it will write it. One still on
    // its way out is inert, which would refuse focus.
    next.removeAttribute('hidden')
    next.removeAttribute('inert')
    next.removeAttribute('data-ending-style')
    if (!isShown(current!)) next.setAttribute('data-starting-style', '')
    next.focus({ preventScroll: true })
    return true
  }

  const start = (value: string) =>
    enter.request(() => {
      const element = elements.get(value)
      if (element) flushStyles(element)
      if (currentOf(state, options) === value && !isShown(value)) {
        // A renderer that never wrote what `moveFocus` did would not take it back.
        element?.removeAttribute('data-starting-style')
        set('shown', [...(state.shown ?? []), value])
      }
    })

  const leave = (value: string) => {
    if (exits.has(value)) return
    const element = elements.get(value)
    if (!element) {
      hide(value)
      return
    }
    // Written ahead of the renderer: without an exit style the message is gone in this frame.
    element.setAttribute('data-ending-style', '')
    const isAnimated =
      element.getAnimations?.().some((each) => {
        return each.effect?.getComputedTiming?.().iterations !== Infinity
      }) ?? false
    if (!isAnimated) {
      element.removeAttribute('data-ending-style')
      hide(value)
      return
    }
    const exit = createAnimationsFinished({ getElement: () => element })
    exits.set(value, exit.cancel)
    exit.run(() => hide(value))
  }

  const say = (value: string) => {
    if (!hasStatus) {
      if (process.env.NODE_ENV !== 'production') warn(ANNOUNCEMENT_BANNER_STATUS_WARNING)
      return
    }
    const given = options.items.find((item) => item.value === value)?.announcement
    const element = elements.get(value)
    status.announce(given ?? (element ? getText(element, closes) : ''))
  }

  const check = () => {
    if (process.env.NODE_ENV === 'production') return
    checks.start(0, () => {
      for (const message of getAnnouncementBannerWarnings(options.items, elements.keys())) {
        warn(message)
      }
    })
  }

  /** Brings focus, the enter and exit styles and the Status in line with what is current now. */
  const settle = () => {
    if (!root) return
    followStorage()
    if (!options.items) return
    // A renderer can bind the Items after the Root: until one is there, nothing is known.
    if (state.shown === null && elements.size === 0 && options.items.length > 0) {
      check()
      return
    }
    const { rendered } = state
    if (
      !rendered ||
      rendered.size !== elements.size ||
      [...rendered].some((each) => !elements.has(each))
    ) {
      set('rendered', new Set(elements.keys()))
      // The prehydration script may have shown another message than the renderer hydrates.
      for (const [value, element] of elements) {
        element.toggleAttribute('hidden', itemOf(value, state, options).hidden)
      }
      showRegion()
      check()
    }
    const after = snapshot()
    const { current } = after
    const previous = before
    before = after
    if (state.shown === null || !previous) {
      for (const value of after.values) known.add(value)
      set('shown', current === null ? [] : [current])
      return
    }
    if (after.values.some((value, index) => value !== previous.values[index])) check()
    if (current !== previous.current) {
      const was = previous.current
      const doc = ownerDocument(root)
      const active = activeElement(doc)
      const isLost = !active || active === doc.body
      const hadFocus =
        was !== null &&
        ((isLost && state.held === was) || contains(elements.get(was) ?? null, active))
      const isFocused = hadFocus && moveFocus(current)
      status.clear()
      if (current !== null) {
        if (!isFocused && isAnnouncementBannerArrival(previous, after, known)) say(current)
        known.add(current)
      }
    }
    if (current !== null) {
      exits.get(current)?.()
      exits.delete(current)
      if (!isShown(current)) start(current)
    }
    for (const value of state.shown) if (value !== current) leave(value)
  }

  const plan = () => {
    if (isPlanned) return
    isPlanned = true
    queueMicrotask(() => {
      isPlanned = false
      isReleased = false
      if (!instance.destroyed) instance.batch(settle)
    })
  }

  const change = (
    ids: readonly string[],
    reason: AnnouncementBannerDismissedChangeReason,
    event?: Event,
    trigger?: Element,
  ) => {
    const next = keepAnnouncementBannerDismissed(state.dismissed, ids)
    if (next === state.dismissed) return
    const isChanged = context.change('dismissed', next, { reason, event, trigger })
    if (isChanged && stored && reason !== REASONS.storage) {
      const raw = serializeAnnouncementBannerStorage(next)
      stored.write(raw)
      isKept = serializeAnnouncementBannerStorage(stored.read() ?? []) === raw
    }
    settle()
  }

  const dismiss: AnnouncementBannerApi['dismiss'] = (value, reason, event, trigger) => {
    if (!isAnnouncementBannerDismissible(options.items ?? [], value)) return
    change(addAnnouncementBannerDismissed(getLatest(), value), reason, event, trigger)
  }

  const actions: AnnouncementBannerActions = {
    dismiss: (value) => instance.batch(() => dismiss(value, REASONS.imperativeAction)),
    reset: (value) =>
      instance.batch(() =>
        change(resetAnnouncementBannerDismissed(getLatest(), value), REASONS.imperativeAction),
      ),
  }

  return {
    dismiss,
    commit() {
      // A renderer may bind the Items again in the commit that removes one: `plan` waits for them.
      if (!isReleased) settle()
    },
    attachRoot(element) {
      root = element
      if (options.items) check()
      const doc = ownerDocument(element)
      const holderOf = (target: Element | null) => {
        for (const [value, item] of elements) if (contains(item, target)) return value
        return null
      }
      connect()
      let watched: readonly unknown[] | undefined
      // Followed: a web element gets `actionsRef` as a property after it is upgraded.
      let actionsRef = options.actionsRef
      if (actionsRef) actionsRef.current = actions
      const stops = [
        () => disconnect(),
        // A web element commits nothing when a property such as `items` changes.
        instance.watch((tracker) => {
          const view = instance.view(tracker)
          const { items, storageKey, storage } =
            view.options as unknown as AnnouncementBannerOptions
          const next = [
            items,
            storageKey,
            storage,
            (view.state as AnnouncementBannerView).dismissed,
          ]
          if (watched?.some((each, index) => each !== next[index])) plan()
          watched = next
        }),
        instance.watch((tracker) => {
          const next = (instance.view(tracker).options as unknown as AnnouncementBannerOptions)
            .actionsRef
          if (next === actionsRef) return
          if (actionsRef?.current === actions) actionsRef.current = null
          actionsRef = next
          if (next) next.current = actions
        }),
        instance.watch((tracker) => {
          if ((instance.view(tracker).state as AnnouncementBannerView).shown === null) plan()
        }),
        addEventListener(element as HTMLElement, 'focusin', (event) => {
          left.clear()
          const from = event.relatedTarget as HTMLElement | null
          // Coming back to the window has no `relatedTarget`: the origin stays the one before it.
          if (!contains(element, from) && (from || state.held === null)) origin = from
          const value = holderOf(getTarget(event) as Element | null)
          if (value !== state.held) set('held', value)
        }),
        addEventListener(element as HTMLElement, 'focusout', () => {
          // A tick later, when the document knows where focus went: it stays in a window that lost it.
          left.start(0, () => {
            if (state.held === null || holderOf(activeElement(doc)) === state.held) return
            instance.batch(() => {
              set('held', null)
              settle()
            })
          })
        }),
      ]
      return () => {
        for (const stop of stops) stop()
        stored = null
        if (actionsRef?.current === actions) actionsRef.current = null
        for (const cancel of exits.values()) cancel()
        exits.clear()
        enter.cancel()
        left.clear()
        checks.clear()
        root = null
        origin = null
      }
    },
    attachRegion(element) {
      region = element
      // A renderer can bind the Region after the Items.
      if (state.rendered) showRegion()
      return () => {
        region = null
      }
    },
    attachStatus(element) {
      status.setStatusElement(element)
      hasStatus = true
      return () => {
        status.setStatusElement(null)
        hasStatus = false
      }
    },
    registerItem(value, element) {
      elements.set(value, element)
      plan()
      return () => {
        if (elements.get(value) !== element) return
        elements.delete(value)
        isReleased = true
        plan()
      }
    },
    registerClose(element) {
      closes.add(element)
      return () => closes.delete(element)
    },
  }
}

const apis = new WeakMap<AnyInstance, AnnouncementBannerApi>()

const statusStyle = /* @__PURE__ */ styleToString(visuallyHidden as Record<string, unknown>)

const rootState = (state: AnnouncementBannerView, options: AnnouncementBannerOptions) => ({
  current: currentOf(state, options),
})

/**
 * AnnouncementBanner as a primitive: the strip above the header that shows one message of a queue at
 * a time. The Root holds the queue and the dismissed ids, keeps them, and moves focus when the
 * message that holds it goes; the Region is the landmark; the Status says a message that arrives
 * after the page was hydrated. The Items are `announcementBannerItemPrimitive`.
 */
export const announcementBannerPrimitive = /* @__PURE__ */ definePrimitive({
  name: 'announcement-banner',
  options: announcementBannerOptions,
  state: (options) => ({
    persist: persistOf(options as AnnouncementBannerOptions),
    rendered: null as ReadonlySet<string> | null,
    held: null as string | null,
    shown: null as readonly string[] | null,
  }),
  // The stored ids, before the first paint after hydration: a server knows only its props.
  client: (state, host) => {
    const view = state as AnnouncementBannerView
    const doc = host.document ?? (typeof document === 'undefined' ? undefined : document)
    const win = doc?.defaultView
    const ids = win && storedOf(win, view.persist).read()
    if (!ids || keepAnnouncementBannerDismissed(view.dismissed, ids) === view.dismissed) return {}
    return { dismissed: ids, shown: null } as never
  },
  api: (context): AnnouncementBannerApi => {
    // One per instance: a renderer that keeps a destroyed instance (StrictMode) builds the api
    // again, while the parts stay bound.
    let api = apis.get(context.instance)
    if (!api) {
      api = createAnnouncementBannerApi(context as never)
      apis.set(context.instance, api)
    }
    context.onCommit(api.commit)
    return api
  },
  slots: (slot) => ({
    root: slot({
      bind: (el, part) => part.api.attachRoot(el),
      state: rootState,
    }),
    region: slot({
      attrs: {
        'aria-label': (_, options) => getAnnouncementBannerLabels(options.labels).region,
        hidden: (state, options) => on(isRegionHidden(state, options)),
      },
      bind: (el, part) => part.api.attachRegion(el as HTMLElement),
      state: rootState,
    }),
    status: slot({
      attrs: {
        role: 'status',
        'aria-live': 'polite',
        'aria-atomic': 'true',
        style: statusStyle,
      },
      bind: (el, part) => part.api.attachStatus(el as HTMLElement),
      state: rootState,
    }),
  }),
})

export const announcementBannerTags = {
  root: 'div',
  region: 'section',
  status: 'div',
} as const

const itemOptions = /* @__PURE__ */ defineOptions({
  value: /* @__PURE__ */ opt.string({
    required: true,
    doc: "The `value` of the message in the Root's `items`.",
  }),
  /** The enclosing Root's instance, which the Item reads when it is made. */
  root: /* @__PURE__ */ opt.value<AnyInstance | undefined>({ internal: true }),
})

type ItemOptions = ResolvedOptions<typeof itemOptions>
type RootLink = Linked<typeof announcementBannerPrimitive>

export interface AnnouncementBannerItemView {
  readonly root: RootLink | undefined
}

const partOf = (state: AnnouncementBannerItemView, { value }: ItemOptions) =>
  state.root
    ? itemOf(
        value,
        state.root.state as AnnouncementBannerView,
        state.root.options as AnnouncementBannerOptions,
      )
    : { current: false, hidden: true, starting: false, ending: false }

const itemState = (state: AnnouncementBannerItemView, options: ItemOptions) => {
  const { current, starting, ending } = partOf(state, options)
  const transitionStatus: 'starting' | 'ending' | undefined = starting
    ? 'starting'
    : ending
      ? 'ending'
      : undefined
  return { value: options.value, current, transitionStatus }
}

export interface AnnouncementBannerItemApi {
  attachItem(element: Element): () => void
  attachClose(element: Element): (() => void) | undefined
  dismiss(event: Event, trigger: Element): void
}

/**
 * An AnnouncementBanner.Item as a primitive: one message, `hidden` unless it is the current one or
 * on its way out, and its Close, which is absent for a message that is not dismissible. The
 * renderer gives it its Root's instance (`root`).
 */
export const announcementBannerItemPrimitive = /* @__PURE__ */ definePrimitive({
  name: 'announcement-banner-item',
  options: itemOptions,
  uses: [
    /* @__PURE__ */ pressable({
      slot: 'close',
      disabled: () => false,
      native: (_: unknown, props: { nativeButton?: boolean | undefined }) =>
        props.nativeButton ?? true,
    }),
  ],
  state: (options: ItemOptions) => ({
    root: {
      ...linked<typeof announcementBannerPrimitive>(),
      initial: options.root,
    } as unknown as ReturnType<typeof linked<typeof announcementBannerPrimitive>>,
  }),
  api: (context): AnnouncementBannerItemApi => {
    const { instance } = context
    const rootApi = () =>
      (context.state as unknown as AnnouncementBannerItemView).root?.instance.api as
        | AnnouncementBannerApi
        | undefined
    return {
      attachItem(element) {
        let release: (() => void) | undefined
        const stop = instance.watch((tracker) => {
          const { value } = instance.view(tracker).options as unknown as ItemOptions
          release?.()
          release = rootApi()?.registerItem(value, element as HTMLElement)
        })
        return () => {
          stop()
          release?.()
        }
      },
      attachClose: (element) => rootApi()?.registerClose(element),
      dismiss: (event, trigger) =>
        rootApi()?.dismiss(context.options.value, REASONS.closePress, event, trigger),
    }
  },
  slots: (slot) => ({
    root: slot({
      attrs: {
        role: 'group',
        tabindex: '-1',
        'data-value': (_, options) => options.value,
        hidden: (state, options) => on(partOf(state as never, options).hidden),
        inert: (state, options) => on(partOf(state as never, options).ending),
        'data-starting-style': (state, options) => on(partOf(state as never, options).starting),
        'data-ending-style': (state, options) => on(partOf(state as never, options).ending),
      },
      bind: (el, part) => part.api.attachItem(el),
      state: (state, options) => itemState(state as never, options),
    }),
    close: slot({
      props: {
        nativeButton: /* @__PURE__ */ opt.boolean({
          default: true,
          doc: 'Whether the component renders a native `<button>` element when replacing it via the `render` prop.',
        }),
      },
      attrs: {
        'aria-label': (state) =>
          getAnnouncementBannerLabels(
            (state as unknown as AnnouncementBannerItemView).root?.options.labels,
          ).close,
      },
      press: ({ api, el }, event) => api.dismiss(event, el),
      instant: true,
      present: (state, options) =>
        isAnnouncementBannerDismissible(
          (state as unknown as AnnouncementBannerItemView).root?.options.items ?? [],
          options.value,
        ),
      bind: (el, part) => part.api.attachClose(el),
      state: (state, options) => itemState(state as never, options),
    }),
  }),
})

export const announcementBannerItemTags = { root: 'div', close: 'button' } as const

/** The text of the docs data (`scripts/ui/docs/primitive.ts`): what the descriptors cannot hold. */
export const announcementBannerDocs = {
  component: 'AnnouncementBanner',
  source: 'packages/ui-dom/src/announcement-banner.ts',
  parts: {
    Root: {
      slot: 'root',
      export: 'AnnouncementBannerRoot',
      description:
        'Holds the messages and which of them the reader dismissed, and shows one at a time.\nRenders a `<div>` element.',
      options: true,
    },
    Status: {
      slot: 'status',
      export: 'AnnouncementBannerStatus',
      description:
        'The visually hidden live region that says a message which arrives after the page loaded. Place it in\nthe Root, outside the Region.\nRenders a `<div>` element.',
    },
    Region: {
      slot: 'region',
      export: 'AnnouncementBannerRegion',
      description:
        'The landmark around the messages, named by `labels.region`, hidden while none is shown.\nRenders a `<section>` element.',
    },
    Item: {
      slot: 'root',
      primitive: announcementBannerItemPrimitive,
      export: 'AnnouncementBannerItem',
      description:
        'One message. It is hidden unless it is the one shown, and takes focus when the one before it is\ndismissed.\nRenders a `<div>` element.',
      options: true,
      attributes: {
        'data-value': 'The `value` of the message.',
        'data-starting-style': 'Present when the message begins animating in.',
        'data-ending-style': 'Present while the message is animating out.',
      },
    },
    Close: {
      slot: 'close',
      primitive: announcementBannerItemPrimitive,
      export: 'AnnouncementBannerClose',
      description:
        'The button that dismisses its message, named by `labels.close`. It renders nothing for a message that\nis not dismissible.\nRenders a `<button>` element.',
    },
  },
}

const SAMPLE_ITEMS: readonly AnnouncementBannerItem[] = [
  { value: 'outage', priority: 1 },
  { value: 'release' },
]

/** The values the server HTML state space renders (`scripts/ui/ssr-html/ssr-html-derive.ts`). */
export const announcementBannerSamples = {
  items: [
    SAMPLE_ITEMS,
    [{ value: 'outage', priority: 1, dismissible: false }, { value: 'release' }],
  ],
  defaultDismissed: [undefined, ['outage'], ['outage', 'release']],
}

export const announcementBannerTree: PartTree = {
  component: 'AnnouncementBanner',
  root: {
    part: 'Root',
    options: true,
    bind: { items: { from: 'items', default: SAMPLE_ITEMS } },
    children: [
      { part: 'Status' },
      {
        part: 'Region',
        children: [
          {
            part: 'Item',
            props: { value: 'outage' },
            children: ['Uploads are failing.', { part: 'Close', children: ['x'] }],
          },
          {
            part: 'Item',
            props: { value: 'release' },
            children: ['Version 4 is out.', { part: 'Close', children: ['x'] }],
          },
        ],
      },
    ],
  },
}
