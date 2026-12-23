import {
  FOLLOW_PRESS_PAUSE,
  LIVE_ANNOUNCER_CLEAR_DELAY,
  LOG_ANNOUNCE,
  LOG_DEFAULTS,
  LOG_IGNORE_ATTRIBUTE,
  LOG_STATUS_WARNING,
  LOG_VIRTUALIZER_ANCHOR_WARNING,
  LOG_VIRTUALIZER_SCROLLER_WARNING,
  REASONS,
  diffLogItems,
  getFollowElementTarget,
  getLogAnnouncements,
  getLogJumpLabel,
  getLogWarnings,
  visuallyHiddenCssText,
} from '@hamur/ui-core'
import type { LogAnnounce, LogLabels } from '@hamur/ui-core'
import { defineOptions, definePrimitive, opt, pressable } from '@hamur/ui-core/primitive/index'
import type {
  AnyInstance,
  Context,
  PartContext,
  PartTree,
  ResolvedOptions,
} from '@hamur/ui-core/primitive/index'
import { ownerDocument, ownerWindow } from '@hamur/ui-utils/owner'
import { activeElement, contains } from '@hamur/ui-utils/shadowDom'
import { warn } from '@hamur/ui-utils/warn'
import { mergeInDocumentOrder } from './document-order'
import { FollowController, scrollToInstantly } from './follow'
import { Timeout } from './popups/timeout'
import { getOrCreate } from './root-input'
import { keepScrollAnchor, recordScrollAnchors } from './scroll-anchor'
import type { ScrollAnchorRecord } from './scroll-anchor'
import { watchVirtualizers } from './virtualizer-host'
import type { VirtualizerHandle } from './virtualizer-host'

export interface LogActions {
  /** Scrolls to the end and follows it again. */
  scrollToEnd(): void
}

type ActionsRef =
  | ((actions: LogActions | null) => void)
  | { current: LogActions | null }
  | null
  | undefined

const logOptions = /* @__PURE__ */ defineOptions({
  following: /* @__PURE__ */ opt.boolean({
    controlled: true,
    default: LOG_DEFAULTS.following,
    reasons: [REASONS.scroll, REASONS.triggerPress, REASONS.imperativeAction],
    doc: 'Whether the log stays at its end as lines are added. Scrolling away from the end releases\nit; returning to the end follows again.',
  }),
  endThreshold: /* @__PURE__ */ opt.number({
    default: LOG_DEFAULTS.endThreshold,
    doc: 'How close to the end counts as at the end, in px.',
  }),
  announce: /* @__PURE__ */ opt.enum(LOG_ANNOUNCE, {
    default: LOG_DEFAULTS.announce,
    doc: 'What screen readers hear of new Items: their `text`, only their `count`, or nothing (`off`).\n`native` leaves the announcements to the browser and the `log` role, for plain appended text.',
  }),
  announceDelay: /* @__PURE__ */ opt.number({
    default: LOG_DEFAULTS.announceDelay,
    doc: 'How long new Items are collected before they are announced together, in milliseconds.',
  }),
  announceLimit: /* @__PURE__ */ opt.number({
    default: LOG_DEFAULTS.announceLimit,
    doc: 'The most Items announced by their text at once; above it their number is announced.',
  }),
  labels: /* @__PURE__ */ opt.value<Partial<LogLabels>>({
    doc: "The texts, in English by default: JumpToEnd's (`jumpToEnd`, and `unread` with new Items) and\nthe announcement of several Items (`added`). `{count}` is replaced; an empty `added` is not\nannounced.",
  }),
  actionsRef: /* @__PURE__ */ opt.value<ActionsRef>({
    doc: 'A ref to imperative actions: `scrollToEnd()`.',
  }),
  /** The announced text of an Item, for a component made of Log; `null` announces nothing. */
  getItemText: /* @__PURE__ */ opt.callback<(item: Element) => string | null>({ internal: true }),
  /** The element the log opens at while not following, for a component made of Log. */
  getInitialElement: /* @__PURE__ */ opt.callback<() => Element | null>({ internal: true }),
})

export type LogOptions = ResolvedOptions<typeof logOptions>

export interface LogView {
  readonly following: boolean
  /** The Items that arrived since the end was released. */
  readonly unread: number
  readonly atStart: boolean
}

interface LogItemProps {
  pending?: boolean | undefined
  announce?: boolean | undefined
}

/** How many Items in view are remembered as the reader's place. */
const ANCHOR_LIMIT = 10

const on = (flag: unknown) => (flag ? '' : undefined)

const setRef = (ref: ActionsRef, value: LogActions | null) => {
  if (typeof ref === 'function') ref(value)
  else if (ref) ref.current = value
}

const UNREAD_TAGS = new Set(['SCRIPT', 'STYLE', 'TEMPLATE', 'NOSCRIPT'])

/**
 * The text of an Item as it is announced: what is rendered, with the `alt` of its images, a space
 * between blocks, and without what assistive technology does not get or `data-log-ignore` marks.
 */
export function getLogItemText(root: Element) {
  const win = ownerWindow(root)
  let text = ''
  const walk = (node: Node) => {
    if (node.nodeType === 3) {
      text += (node as Text).data
      return
    }
    if (node.nodeType !== 1) return
    const element = node as HTMLElement
    if (
      UNREAD_TAGS.has(element.tagName) ||
      element.hidden ||
      element.getAttribute('aria-hidden') === 'true' ||
      element.hasAttribute(LOG_IGNORE_ATTRIBUTE)
    ) {
      return
    }
    const { display, visibility } = win.getComputedStyle(element)
    if (display === 'none' || visibility === 'hidden') return
    if (element.tagName === 'IMG' || element.tagName === 'BR') {
      text += ` ${element.getAttribute('alt') ?? ''} `
      return
    }
    const inline = display === 'inline' || display === 'contents' || display === ''
    if (!inline) text += ' '
    element.childNodes.forEach(walk)
    if (!inline) text += ' '
  }
  walk(root)
  return text.replace(/\s+/g, ' ').trim()
}

/** JumpToEnd's text when the app gives it none. */
export const logJumpLabel = (state: unknown, options: unknown) =>
  getLogJumpLabel((options as LogOptions).labels, (state as LogView).unread)

/** An Item, or the key of a Virtualizer's row, whose text is read when the batch is written. */
type Entry = Element | string

export interface LogApi {
  attachRoot(): () => void
  attachViewport(element: Element): () => void
  attachContent(element: Element): () => void
  attachItem(element: Element, part: PartContext): () => void
  attachStatus(element: Element): () => void
  attachJump(element: Element): () => void
  /** JumpToEnd's press: to the end, following, with focus on the Viewport. */
  jump(event: Event, trigger: Element): void
  scrollToEnd(): void
  /** Scrolls to the end at once and leaves the following as it is. */
  showEnd(): void
  /** Scrolls an element of the log into view at once and releases the end. */
  scrollToElement(element: Element): void
  /**
   * Takes the Items of the commit in progress as known: a change of content that is not new lines.
   * Nothing is counted, announced or followed again for it.
   */
  resync(): void
  /** Pauses the following as a press on `element` does, so what it opens does not scroll it away. */
  pauseFollowing(element?: Element | null, duration?: number): void
  /** Pauses the following until the returned function is called. */
  holdFollowing(): () => void
  /**
   * Keeps `element` where it is on the screen while the content around it changes, with the
   * following paused, for as long as a press pauses it. A scroll of the reader's moves it.
   */
  keepElement(element: Element): void
  /**
   * Writes a message into the Status now, unless `announce` leaves it silent; with `append` after
   * what is still there.
   */
  announce(text: string, append?: boolean): void
}

/** What a component made of Log gives in place of Log's own. */
export interface LogExtension {
  /** The actions `actionsRef` holds, over Log's. */
  actions?: ((actions: LogActions) => LogActions) | undefined
  /** A development warning in the component's words. */
  warning?: ((message: string) => string) | undefined
  /** Whether a Virtualizer's row is an Item; every row is by default. */
  isItemKey?: ((key: string) => boolean) | undefined
}

/** Log's api over a primitive's context that has Log's options and state. */
export function createLogApi(
  context: Context<any, any>,
  {
    actions: extendActions,
    warning = (message) => message,
    isItemKey = () => true,
  }: LogExtension = {},
): LogApi {
  const { instance } = context
  const state = context.state as LogView
  const options = context.options as LogOptions
  const set = (key: keyof LogView, value: unknown) => {
    if (state[key] !== value) context.set(key as never, value as never)
  }

  let viewport: HTMLElement | null = null
  let content: HTMLElement | null = null
  let status: HTMLElement | null = null
  let jumpButton: HTMLElement | null = null
  let attached = false

  const items = new Map<Element, () => LogItemProps>()
  const fresh = new Set<HTMLElement>()
  let known: HTMLElement[] | null = null
  let cleared = false
  let silent = false
  let scheduled = false

  let records: ScrollAnchorRecord[] = []
  let hint = 0

  let handle: VirtualizerHandle | null = null
  let stopKeys: (() => void) | null = null
  const virtual = () => (handle?.enabled ? handle : null)

  /** The Items counted in `unread` that are still in the log. */
  const arrived = new Set<Entry>()
  /** What is announced next, with what identifies it: a row's key, else the Item. */
  const batch = new Map<Entry, Entry>()
  /** What was still pending when its Item went, or when its batch was announced. */
  const unfinished = new Set<Entry>()
  const batchTimeout = new Timeout()
  const emptyTimeout = new Timeout()
  const checkTimeout = new Timeout()

  // A press asked for the Viewport to take focus: a controlled `following` answers after it.
  let focusViewport = false
  const focusTimeout = new Timeout()

  const change = (following: boolean, reason: string, event?: Event, trigger?: Element) => {
    if (state.following !== following) {
      context.change('following' as never, following as never, { reason, event, trigger } as never)
    }
  }

  // -------------------------------------------------------------------------------------------
  // The position

  let kept: { element: Element; top: number } | null = null
  let keptObserver: ResizeObserver | null = null
  const keptTimeout = new Timeout()

  const topOf = (element: Element) => element.getBoundingClientRect().top

  const letGo = () => {
    kept = null
    keptTimeout.clear()
    keptObserver?.disconnect()
    keptObserver = null
  }

  const keepElementPlace = () => {
    if (!kept || !viewport) return
    if (!kept.element.isConnected) {
      letGo()
      return
    }
    const moved = topOf(kept.element) - kept.top
    if (Math.abs(moved) < 0.5) return
    scrollToInstantly(viewport, viewport.scrollTop + moved)
    follow.rest()
    recordPlace()
  }

  const recordPlace = () => {
    if (!viewport || virtual() || state.following) {
      records = []
      return
    }
    const place = recordScrollAnchors(known ?? [], viewport, hint, ANCHOR_LIMIT)
    hint = place.index
    records = place.records
  }

  const keepPlace = (laidOut: boolean) => {
    if (!viewport || virtual() || state.following) return
    if (!laidOut) {
      // Reading the position lays the change out before the browser may anchor again.
      void viewport.scrollTop
      follow.suspendScrollAnchoring(false)
    }
    const record = records.find((each) => each.element.isConnected)
    const kept = record && keepScrollAnchor(record, viewport, laidOut)
    recordPlace()
    if (kept && !laidOut && Math.abs(kept.moved) >= 1) follow.readMoved(kept.grown)
    else follow.rest()
  }

  const follow = new FollowController(() => ({
    target: 'end',
    threshold: options.endThreshold,
    reattach: true,
    isFollowing: () => state.following,
    onFollowingChange: (following, event) => {
      change(following, REASONS.scroll, event)
    },
    onRead(_, event) {
      if (!viewport) return
      set('atStart', viewport.scrollTop < 1)
      if (event) {
        if (kept) kept.top = topOf(kept.element)
        recordPlace()
      } else {
        check()
      }
    },
    onReleasedUpdate: () => keepPlace(true),
    getWriter: () => {
      const current = virtual()
      return current && { read: () => current.readEnd(), write: () => current.scrollToEnd() }
    },
  }))

  const scrollToEnd = () => {
    change(true, REASONS.imperativeAction)
    follow.sync()
    if (state.following) follow.jump()
  }

  const showEnd = () => {
    if (!viewport) return
    const rows = virtual()
    if (rows) rows.scrollToIndex(rows.getKeys().length - 1, { align: 'end' })
    else scrollToInstantly(viewport, viewport.scrollHeight)
    follow.rest()
    recordPlace()
  }

  const showElement = (element: Element) => {
    if (!viewport) return
    const style = ownerWindow(viewport).getComputedStyle(viewport)
    const margin = ownerWindow(viewport).getComputedStyle(element).scrollMarginTop
    const start =
      (Number.parseFloat(style.scrollPaddingTop) || 0) + (Number.parseFloat(margin) || 0)
    const top = viewport.getBoundingClientRect().top + viewport.clientTop + start
    const rect = element.getBoundingClientRect()
    const target = getFollowElementTarget({
      position: viewport.scrollTop,
      max: viewport.scrollHeight - viewport.clientHeight,
      viewport: 0,
      start: rect.top - top,
      end: rect.bottom - top,
      align: 0,
    })
    scrollToInstantly(viewport, target)
    follow.rest()
    recordPlace()
  }

  // -------------------------------------------------------------------------------------------
  // The Items

  const order = () => {
    const list = (known ?? []).filter((each) => items.has(each) && !fresh.has(each))
    const added = Array.from(fresh).filter((each) => items.has(each))
    fresh.clear()
    return mergeInDocumentOrder(list, added)
  }

  const identify = (entry: Entry) =>
    typeof entry === 'string' ? entry : (virtual()?.getRowKey(entry) ?? entry)

  const enqueue = (entries: readonly Entry[]) => {
    if (options.announce === 'off' || options.announce === 'native') return
    for (const entry of entries) {
      const props = typeof entry === 'string' ? undefined : items.get(entry)?.()
      if (props && (props.announce === false || props.pending)) continue
      // A windowed row is in the batch by its key already.
      if (props && virtual() && Array.from(batch.keys(), itemOf).includes(entry as Element))
        continue
      const identity = identify(entry)
      unfinished.delete(identity)
      batch.set(entry, identity)
    }
    if (batch.size > 0 && !batchTimeout.isStarted()) {
      batchTimeout.start(options.announceDelay, announceBatch)
    }
  }

  const applyChange = (previous: readonly Entry[], next: readonly Entry[], quiet: boolean) => {
    const { added, dropped, trimmed, replaced, reset } = diffLogItems(previous, next)
    for (const entry of [...dropped, ...trimmed]) unfinished.delete(entry)
    if (next.length === 0 && previous.length > 0) cleared = true
    const refilled = cleared && next.length > 0
    if (refilled) cleared = false
    if (quiet) {
      const gone = [...dropped, ...trimmed, ...replaced.map(([entry]) => entry)]
      for (const entry of gone) batch.delete(entry)
      const counted = gone.filter((entry) => arrived.delete(entry)).length
      if (counted > 0) set('unread', Math.max(0, state.unread - counted))
      return
    }
    if (reset || refilled) {
      batch.clear()
      arrived.clear()
      set('unread', 0)
      change(true, REASONS.imperativeAction)
      follow.sync()
      return
    }
    const retracted = new Set(dropped)
    const successors = new Map(replaced)
    const waiting = Array.from(batch)
    batch.clear()
    for (const [entry, identity] of waiting) {
      if (retracted.has(identity)) continue
      const successor = successors.get(identity)
      if (successor === undefined) batch.set(entry, identity)
      else batch.set(successor, successor)
    }
    for (const [entry, successor] of replaced) if (arrived.delete(entry)) arrived.add(successor)
    if (!state.following) {
      const unread = state.unread - dropped.filter((entry) => arrived.delete(entry)).length
      // The oldest that were trimmed stay in the count.
      for (const entry of trimmed) arrived.delete(entry)
      for (const entry of added) arrived.add(entry)
      set('unread', next.length === 0 ? 0 : unread + added.length)
    }
    const finished = replaced.filter(([entry]) => unfinished.delete(entry))
    enqueue([...finished.map(([, successor]) => successor), ...added])
  }

  const readItems = () => {
    const previous = known
    known = order()
    if (previous === null || virtual()) return
    const appended =
      known.length >= previous.length && previous.every((each, index) => known![index] === each)
    applyChange(previous, known, silent)
    if (!appended) keepPlace(false)
  }

  const flush = () => {
    scheduled = false
    if (attached) readItems()
    keepElementPlace()
    follow.suspendScrollAnchoring(false)
  }

  const schedule = () => {
    if (scheduled) return
    scheduled = true
    if (!state.following && !virtual()) follow.suspendScrollAnchoring(true)
    queueMicrotask(flush)
  }

  // -------------------------------------------------------------------------------------------
  // The announcements

  const write = (messages: readonly string[], append = false) => {
    if (messages.length === 0) return
    if (!status) {
      if (process.env.NODE_ENV !== 'production') warn(warning(LOG_STATUS_WARNING))
      return
    }
    const doc = ownerDocument(status)
    const written = messages.map((message) => {
      const element = doc.createElement('div')
      element.textContent = message
      return element
    })
    if (append) status.append(...written)
    else status.replaceChildren(...written)
    emptyTimeout.start(LIVE_ANNOUNCER_CLEAR_DELAY, () => status?.replaceChildren())
  }

  /** The Item an entry is, `undefined` for a row that is not mounted. */
  const itemOf = (entry: Entry) => {
    if (typeof entry !== 'string') return entry
    const row = handle?.getRowElement(entry)
    if (!row?.isConnected) return undefined
    return items.has(row) ? row : Array.from(items.keys()).find((each) => row.contains(each))
  }

  const announceBatch = () => {
    const identities = Array.from(batch.values())
    const entries = Array.from(batch.keys(), itemOf).filter((item, index, all) => {
      if (item && all.indexOf(item) !== index) return false
      const props = item && items.get(item)?.()
      if (props?.pending && virtual()) unfinished.add(identities[index])
      return !props || (props.announce !== false && !props.pending)
    })
    batch.clear()
    const { announce, announceLimit: limit } = options
    const texts: string[] = []
    if (announce === 'text' && entries.length <= limit) {
      for (const item of entries) {
        if (item) texts.push((options.getItemText ?? getLogItemText)(item) ?? '')
      }
    }
    write(
      getLogAnnouncements({
        announce,
        count: entries.length,
        texts,
        limit,
        labels: options.labels,
      }),
    )
  }

  // -------------------------------------------------------------------------------------------
  // The Virtualizer

  let handles: readonly VirtualizerHandle[] = []
  const connect = (inside: readonly VirtualizerHandle[]) => {
    handles = inside
    const next = handles.find((each) => each.getScrollElement() === viewport) ?? null
    if (next !== handle) {
      stopKeys?.()
      stopKeys = null
      handle?.setFollower(null)
      handle = next
      if (next) {
        next.setFollower(
          (writing) =>
            virtual() !== null &&
            state.following &&
            !follow.held &&
            !(writing && follow.hasUnreadMove()),
        )
        stopKeys = next.subscribeKeys((previous, keys) => {
          if (virtual()) applyChange(previous.filter(isItemKey), keys.filter(isItemKey), silent)
        })
      }
      follow.syncScrollAnchoring()
      if (viewport) follow.rest()
    }
    check()
  }

  /** Whether a Virtualizer draws the Items and scrolls something else than the Viewport. */
  const isStray = (each: VirtualizerHandle) => {
    const scroller = each.enabled ? each.getScrollElement() : null
    if (!scroller || scroller === viewport) return false
    return Array.from(items.keys()).some((item) => scroller.contains(item))
  }

  const checked = new Set<string>()
  const check = () => {
    if (process.env.NODE_ENV === 'production' || checkTimeout.isStarted()) return
    // A tick later, so the parts that bind after this one count.
    checkTimeout.start(0, () => {
      if (!viewport) return
      const warnings = getLogWarnings({
        announce: options.announce as LogAnnounce,
        named: Boolean(
          viewport.getAttribute('aria-label')?.trim() ||
          viewport.getAttribute('aria-labelledby')?.trim(),
        ),
        filled: content !== null && viewport.scrollHeight > viewport.clientHeight,
        items: items.size,
        virtual: virtual() !== null,
      })
      if (virtual() && handle!.anchor !== 'end') warnings.push(LOG_VIRTUALIZER_ANCHOR_WARNING)
      if (handles.some(isStray)) warnings.push(LOG_VIRTUALIZER_SCROLLER_WARNING)
      for (const message of warnings) {
        if (checked.has(message)) continue
        checked.add(message)
        warn(warning(message))
      }
    })
  }

  return {
    attachRoot() {
      attached = true
      schedule()
      let ref = options.actionsRef
      const actions: LogActions = extendActions?.({ scrollToEnd }) ?? { scrollToEnd }
      setRef(ref, actions)
      const stop = instance.watch((tracker) => {
        const view = instance.view(tracker)
        const next = (view.options as LogOptions).actionsRef
        if (next !== ref) {
          setRef(ref, null)
          ref = next
          setRef(ref, actions)
        }
        if ((view.state as LogView).following) {
          set('unread', 0)
          arrived.clear()
          records = []
          // JumpToEnd goes away: focus must not fall back to the page.
          const focused = viewport && activeElement(ownerDocument(viewport))
          if (focusViewport || (jumpButton && contains(jumpButton, focused))) {
            viewport?.focus({ preventScroll: true })
          }
          focusViewport = false
        } else {
          recordPlace()
        }
        follow.sync()
      })
      return () => {
        stop()
        setRef(ref, null)
        attached = false
        known = null
        cleared = false
        silent = false
        batch.clear()
        batchTimeout.clear()
        emptyTimeout.clear()
        checkTimeout.clear()
        focusTimeout.clear()
      }
    },
    attachViewport(element) {
      viewport = element as HTMLElement
      follow.setViewport(viewport)
      const initial = state.following ? null : options.getInitialElement?.()
      if (initial) showElement(initial)
      const stop = watchVirtualizers(element, connect)
      return () => {
        stop()
        letGo()
        connect([])
        follow.setViewport(null)
        viewport = null
        records = []
      }
    },
    attachContent(element) {
      content = element as HTMLElement
      follow.setContent(content)
      return () => {
        follow.setContent(null)
        content = null
      }
    },
    attachItem(element, part) {
      const item = element as HTMLElement
      const props = () => part.props as LogItemProps
      items.set(item, props)
      fresh.add(item)
      schedule()
      let pending = Boolean(props().pending)
      const stop = part.watchProps?.(() => {
        const was = pending
        pending = Boolean(props().pending)
        if (was && !pending && attached) enqueue([item])
      })
      return () => {
        stop?.()
        if (props().pending && !virtual()) unfinished.add(item)
        items.delete(item)
        fresh.delete(item)
        schedule()
      }
    },
    attachStatus(element) {
      status = element as HTMLElement
      return () => {
        status = null
      }
    },
    attachJump(element) {
      jumpButton = element as HTMLElement
      return () => {
        jumpButton = null
      }
    },
    jump(event, trigger) {
      focusViewport = true
      focusTimeout.start(0, () => {
        focusViewport = false
      })
      change(true, REASONS.triggerPress, event, trigger)
      follow.sync()
    },
    scrollToEnd,
    showEnd,
    scrollToElement(element) {
      change(false, REASONS.imperativeAction)
      follow.sync()
      showElement(element)
    },
    resync() {
      silent = true
      schedule()
      // Past the flush and the Virtualizer's keys, which this commit has queued.
      queueMicrotask(() =>
        queueMicrotask(() => {
          silent = false
        }),
      )
    },
    pauseFollowing: (element, duration) => follow.pause(element, duration),
    holdFollowing: () => follow.hold(),
    keepElement(element) {
      letGo()
      if (!viewport || !contains(viewport, element)) return
      kept = { element, top: topOf(element) }
      keptTimeout.start(FOLLOW_PRESS_PAUSE, letGo)
      follow.pause(element)
      const Observer = (ownerWindow(viewport) as typeof globalThis).ResizeObserver
      if (!content || typeof Observer !== 'function') return
      // Made after the follow's own observer, so it corrects what that one leaves.
      keptObserver = new Observer(keepElementPlace)
      keptObserver.observe(content)
    },
    announce(text, append) {
      if (options.announce === 'text' || options.announce === 'count') {
        write(
          [text].filter((each) => each.trim() !== ''),
          append,
        )
      }
    },
  }
}

// An instance that is destroyed and kept again builds its api again, while parts hold the first.
const apis = new WeakMap<AnyInstance, LogApi>()

const apiOf = (part: { api: unknown }) => part.api as LogApi

/**
 * Log as a primitive: the Viewport is the scroller, with the `log` role, a tab stop and the name the
 * app gives it, and stays at its end while `following` (`FollowController`). While released it keeps
 * the lines in view still and counts the Items that arrive, which JumpToEnd says. The Viewport is
 * `aria-live="off"`: new Items are collected and written into the Status, one element each
 * (`announce`). A Virtualizer inside the Viewport is asked for every scroll write.
 */
export const logPrimitive = /* @__PURE__ */ definePrimitive({
  name: 'log',
  options: logOptions,
  uses: [
    /* @__PURE__ */ pressable({
      slot: 'jumpToEnd',
      disabled: () => false,
      native: (_: unknown, props: { nativeButton?: boolean }) => props.nativeButton ?? true,
    }),
  ],
  state: () => ({ unread: 0, atStart: false }),
  api: (context) => getOrCreate(apis, context.instance, () => createLogApi(context as never)),
  slots: (slot) => ({
    root: slot({
      attrs: {
        'data-following': (state) => on(state.following),
        'data-unread': (state) => on(state.unread > 0),
      },
      bind: (_, part) => apiOf(part).attachRoot(),
      state: (state) => ({ following: state.following, unread: state.unread }),
    }),
    viewport: slot({
      props: {
        renderBeforeHydration: /* @__PURE__ */ opt.boolean({
          default: false,
          doc: 'Whether to render an inline script that scrolls to the end before React hydrates, so\nserver-rendered HTML shows the latest lines at once.',
        }),
      },
      attrs: {
        role: 'log',
        'aria-live': (_, options) => (options.announce === 'native' ? undefined : 'off'),
        tabindex: '0',
        'data-following': (state) => on(state.following),
        'data-at-start': (state) => on(state.atStart),
      },
      bind: (el, part) => apiOf(part).attachViewport(el),
      state: (state) => ({ following: state.following, atStart: state.atStart }),
    }),
    content: slot({ bind: (el, part) => apiOf(part).attachContent(el) }),
    item: slot({
      props: {
        key: /* @__PURE__ */ opt.value<string>({ internal: true }),
        pending: /* @__PURE__ */ opt.boolean({
          default: false,
          doc: 'Whether the item is still being written. It is announced once, when this turns `false`.',
        }),
        announce: /* @__PURE__ */ opt.boolean({
          default: true,
          doc: "Whether the item is announced. Pass `false` for the reader's own message or a noisy line.",
        }),
      },
      attrs: {
        'aria-busy': (_, __, props) => (props.pending ? 'true' : undefined),
        'data-pending': (_, __, props) => on(props.pending),
      },
      bind: (el, part) => apiOf(part).attachItem(el, part),
      state: (_, __, props) => ({ pending: Boolean(props.pending) }),
    }),
    jumpToEnd: slot({
      props: {
        keepMounted: /* @__PURE__ */ opt.boolean({
          default: false,
          doc: 'Whether to keep the button in the DOM, `inert`, while the log follows its end.',
        }),
        nativeButton: /* @__PURE__ */ opt.boolean({
          default: true,
          doc: 'Whether the component renders a native `<button>` element when replacing it\nvia the `render` prop.\nSet to `false` if the rendered element is not a button (for example, `<div>`).',
        }),
      },
      attrs: {
        inert: (state) => on(state.following),
        'data-count': (state) => (state.unread > 0 ? String(state.unread) : undefined),
      },
      present: (state, _, props) => !state.following || props.keepMounted,
      press: (part, event) => apiOf(part).jump(event, part.el),
      bind: (el, part) => apiOf(part).attachJump(el),
      state: (state) => ({ following: state.following, unread: state.unread }),
    }),
    status: slot({
      attrs: { 'aria-live': 'polite', style: visuallyHiddenCssText },
      bind: (el, part) => apiOf(part).attachStatus(el),
    }),
  }),
})

/** The element each part renders as (`scripts/ui/gen-parts.ts`). */
export const logTags = {
  root: 'div',
  viewport: 'div',
  content: 'div',
  item: 'div',
  jumpToEnd: 'button',
  status: 'div',
} as const

const FOLLOWING = { 'data-following': 'Present while the log stays at its end.' }

/** The text of the docs data (`scripts/ui/docs/primitive.ts`): what the descriptors cannot hold. */
export const logDocs = {
  component: 'Log',
  source: 'packages/ui-dom/src/log.ts',
  parts: {
    Root: {
      slot: 'root',
      export: 'LogRoot',
      description:
        'Groups the parts of a log: lines that are added at the end, such as a chat or live output.\nRenders a `<div>` element.',
      options: true,
      props: {
        defaultFollowing: {
          description: 'Whether the log stays at its end when the component is initially rendered.',
        },
        onFollowingChange: {
          type: '((following: boolean, eventDetails: LogRootFollowingChangeEventDetails) => void)',
          description: 'Event handler called when the log follows its end or is released from it.',
        },
        announce: { type: 'LogAnnounce' },
        labels: { type: 'Partial<LogLabels>' },
        actionsRef: { type: 'React.RefObject<LogRootActions | null>' },
      },
      attributes: {
        ...FOLLOWING,
        'data-unread': 'Present while there are items that arrived after the end was released.',
      },
    },
    Viewport: {
      slot: 'viewport',
      export: 'LogViewport',
      description:
        'The scroll container, focusable and with the `log` role. Name it with `aria-label` or\n`aria-labelledby`. Renders a `<div>` element.',
      attributes: {
        ...FOLLOWING,
        'data-at-start': 'Present while the log is scrolled to its start.',
      },
    },
    Content: {
      slot: 'content',
      export: 'LogContent',
      description: 'The box that holds the items and grows with them.\nRenders a `<div>` element.',
    },
    Item: {
      slot: 'item',
      export: 'LogItem',
      description:
        'One line or message: what is counted and announced. Elements inside it with `data-log-ignore`\nare left out of the announcement. Renders a `<div>` element.',
      attributes: { 'data-pending': 'Present while the item is still being written.' },
    },
    JumpToEnd: {
      slot: 'jumpToEnd',
      export: 'LogJumpToEnd',
      description:
        'Scrolls to the end, follows it again and moves focus to the Viewport. Rendered only while the\nend is not followed; without children it says how many items are new.\nRenders a `<button>` element.',
      attributes: { 'data-count': 'The number of new items, while there are any.' },
    },
    Status: {
      slot: 'status',
      export: 'LogStatus',
      description:
        'The visually hidden live region new items are announced in. Place it last in the Root.\nRenders a `<div>` element.',
    },
  },
}

export const logTree: PartTree = {
  component: 'Log',
  root: {
    part: 'Root',
    options: true,
    children: [
      {
        part: 'Viewport',
        props: { 'aria-label': 'Build output', style: { height: 100, overflow: 'auto' } },
        bind: { renderBeforeHydration: 'renderBeforeHydration' },
        children: [
          {
            part: 'Content',
            children: [
              { part: 'Item', children: ['Installing'] },
              { part: 'Item', children: ['Compiling'] },
              { part: 'Item', props: { pending: true }, children: ['Testing'] },
            ],
          },
        ],
      },
      { part: 'JumpToEnd' },
      { part: 'Status' },
    ],
  },
}
