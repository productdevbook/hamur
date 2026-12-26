import {
  MESSAGE_THREAD_ANNOUNCE,
  MESSAGE_THREAD_DEFAULTS,
  MESSAGE_THREAD_INITIAL_POSITION,
  MESSAGE_THREAD_UNREAD_KEY,
  REASONS,
  clampMessageThreadBranch,
  diffLogItems,
  getMessageThreadAnnouncement,
  getMessageThreadBranchCount,
  getMessageThreadBranchLabel,
  getMessageThreadDate,
  getMessageThreadDay,
  getMessageThreadKeyTarget,
  getMessageThreadLabels,
  getMessageThreadLogWarning,
  getMessageThreadReplying,
  getMessageThreadRowKey,
  getMessageThreadTime,
  getMessageThreadWarnings,
  isMessageThreadMessageKey,
  isMessageThreadTailReplaced,
  visuallyHiddenCssText,
} from '@hamur/ui-core'
import type { MessageThreadDateText, MessageThreadLabels } from '@hamur/ui-core'
import {
  defineOptions,
  definePrimitive,
  linked,
  opt,
  pressable,
  ref,
} from '@hamur/ui-core/primitive/index'
import type {
  AnyInstance,
  Context,
  PartContext,
  PartNode,
  PartTree,
  ResolvedOptions,
} from '@hamur/ui-core/primitive/index'
import { addEventListener } from '@hamur/ui-utils/addEventListener'
import { ownerDocument, ownerWindow } from '@hamur/ui-utils/owner'
import { activeElement, contains, getTarget } from '@hamur/ui-utils/shadowDom'
import { warn } from '@hamur/ui-utils/warn'
import { mergeInDocumentOrder } from './document-order'
import { createLogApi, getLogItemText, logJumpLabel, logPrimitive } from './log'
import type { LogActions, LogApi, LogView } from './log'
import { Frame, Timeout } from './popups/timeout'
import { getOrCreate } from './root-input'
import { watchVirtualizers } from './virtualizer-host'
import type { VirtualizerHandle } from './virtualizer-host'

export interface MessageThreadActions extends LogActions {
  /**
   * Scrolls a message to the start of the Viewport and releases the end; with `focus` it takes the
   * focus too.
   */
  scrollToMessage(messageId: string, options?: { focus?: boolean | undefined }): void
  /** Scrolls the UnreadMarker to the start of the Viewport and releases the end. */
  scrollToUnread(): void
}

type ActionsRef =
  | ((actions: MessageThreadActions | null) => void)
  | { current: MessageThreadActions | null }
  | null
  | undefined

const messageThreadOptions = /* @__PURE__ */ defineOptions({
  following: /* @__PURE__ */ opt.boolean({
    controlled: true,
    default: MESSAGE_THREAD_DEFAULTS.following,
    reasons: [REASONS.scroll, REASONS.triggerPress, REASONS.imperativeAction, REASONS.initial],
    doc: 'Whether the thread stays at its end as messages are added. Scrolling away from the end releases\nit; returning to the end follows again.',
  }),
  endThreshold: /* @__PURE__ */ opt.number({
    default: MESSAGE_THREAD_DEFAULTS.endThreshold,
    doc: 'How close to the end counts as at the end, in px.',
  }),
  announce: /* @__PURE__ */ opt.enum(MESSAGE_THREAD_ANNOUNCE, {
    default: MESSAGE_THREAD_DEFAULTS.announce,
    doc: 'What screen readers hear of new messages: their author and `text`, only their `count`, or nothing\n(`off`).',
  }),
  announceDelay: /* @__PURE__ */ opt.number({
    default: MESSAGE_THREAD_DEFAULTS.announceDelay,
    doc: 'How long new messages are collected before they are announced together, and how long a message\nis `pending` before its wait is announced, in milliseconds.',
  }),
  announceLimit: /* @__PURE__ */ opt.number({
    default: MESSAGE_THREAD_DEFAULTS.announceLimit,
    doc: 'The most messages announced by their text at once; above it their number is announced.',
  }),
  initialPosition: /* @__PURE__ */ opt.enum(MESSAGE_THREAD_INITIAL_POSITION, {
    default: MESSAGE_THREAD_DEFAULTS.initialPosition,
    doc: 'Where the thread opens: at its UnreadMarker (`unread`), with the end released, or at its `end`.\nWithout an UnreadMarker, or with all that follows it in view, it opens at the end.',
  }),
  followOwn: /* @__PURE__ */ opt.boolean({
    default: MESSAGE_THREAD_DEFAULTS.followOwn,
    doc: "Whether a new message of the reader's own brings the view back to the end.",
  }),
  locale: /* @__PURE__ */ opt.string({
    doc: "The locale of the dates and times, the runtime's by default. Pass it with server rendering.",
  }),
  timeZone: /* @__PURE__ */ opt.string({
    doc: "The time zone of the dates and times, the runtime's by default. Pass it with server rendering.",
  }),
  labels: /* @__PURE__ */ opt.value<Partial<MessageThreadLabels>>({
    doc: "The texts, in English by default. JumpToEnd's: `jumpToEnd`, and `unread` with new messages. The\nannouncements: `message`, `added` for several, `replying`, and `branch`; an empty one is not\nannounced. The parts': `unreadMarker`, `branches`, `previousBranch`, `nextBranch`.",
  }),
  actionsRef: /* @__PURE__ */ opt.value<ActionsRef>({
    doc: 'A ref to imperative actions: `scrollToEnd()`, `scrollToMessage(id, { focus })` and\n`scrollToUnread()`.',
  }),
})

export type MessageThreadOptions = ResolvedOptions<typeof messageThreadOptions>

export interface MessageThreadView extends LogView {
  /** The moment of now for "Today"; `null` until the page is hydrated. */
  readonly now: number | null
}

/** How long after a branch switch its replies may still arrive, where a renderer commits later. */
const SWITCH_WINDOW = 100

/** How many frames a row has to mount in after a Virtualizer scrolled to it. */
const MOUNT_FRAMES = 10

/** How many of the newest rows a Virtualizer keeps mounted: whose a new message is, is read there. */
const NEWEST_ROWS = 10

/** Midnight is at a quarter of an hour in every time zone. */
const QUARTER = 900_000

const on = (flag: unknown) => (flag ? '' : undefined)

const log = logPrimitive.definition

// -----------------------------------------------------------------------------------------------
// The Root

/** A mounted message, as its Root sees it. */
interface Entry {
  readonly element: HTMLElement
  readonly instance: AnyInstance
}

const optionsOf = (entry: Entry) => entry.instance.options as unknown as MessageThreadMessageOptions
const partsOf = (entry: Entry) => entry.instance.state as unknown as MessageThreadMessageView
const isAnnounced = (options: MessageThreadMessageOptions) => options.announce ?? !options.own
const isLeft = (entries: ReadonlyMap<Element, Entry>) => (entry: Entry) =>
  entries.has(entry.element)
const isPending = (entry: Entry) => Boolean(optionsOf(entry).pending)
const authorOf = (entry: Entry) => {
  const { authorElement } = partsOf(entry)
  return authorElement ? getLogItemText(authorElement) : ''
}

export interface MessageThreadApi extends LogApi {
  attachMessage(element: Element, instance: AnyInstance): () => void
  attachUnreadMarker(element: Element): () => void
  /** Focus entered a message, or left it. */
  messageFocusIn(element: Element): void
  messageFocusOut(element: Element): void
  /** The arrow keys, Home and End on a message itself. */
  messageKeyDown(event: KeyboardEvent, element: Element): void
  /**
   * Another branch of a message is shown: what follows the message is not new. After a branch that
   * was `added` only what comes in the same change is not.
   */
  branchSwitched(message: Element | undefined, branch: number, count: number, added?: boolean): void
  scrollToMessage: MessageThreadActions['scrollToMessage']
  scrollToUnread: MessageThreadActions['scrollToUnread']
}

function createThreadApi(context: Context<any, any>): MessageThreadApi {
  const { instance } = context
  const state = context.state as MessageThreadView
  const options = context.options as MessageThreadOptions

  const entries = new Map<Element, Entry>()
  const fresh = new Set<Entry>()
  /** The messages in document order; `null` before the first render. */
  let ordered: Entry[] | null = null
  let attached = false
  let scheduled = false
  let cleared = false

  let viewport: HTMLElement | null = null
  let marker: HTMLElement | null = null
  let handle: VirtualizerHandle | null = null
  let stopKeys: (() => void) | null = null
  const virtual = () => (handle?.enabled ? handle : null)

  const checkTimeout = new Timeout()
  const mountFrame = new Frame()

  // -------------------------------------------------------------------------------------------
  // Log's behavior, with the text of a message

  const base = createLogApi(
    {
      ...context,
      options: Object.create(context.options as object, {
        getItemText: {
          value: (item: Element) => {
            const entry = entries.get(item)
            const body = entry && partsOf(entry).bodyElement
            if (!body) return ''
            return getMessageThreadAnnouncement(
              options.labels,
              authorOf(entry),
              getLogItemText(body),
            )
          },
        },
      }),
    } as Context<any, any>,
    {
      actions: ({ scrollToEnd }): MessageThreadActions => ({
        scrollToEnd() {
          mountFrame.cancel()
          scrollToEnd()
        },
        scrollToMessage,
        scrollToUnread,
      }),
      warning: getMessageThreadLogWarning,
      isItemKey: isMessageThreadMessageKey,
    },
  )

  const release = (reason: string, event?: Event) => {
    if (state.following) {
      context.change('following' as never, false as never, { reason, event } as never)
    }
  }

  // -------------------------------------------------------------------------------------------
  // Where it opens

  let opened: 'unread' | 'end' | null = null
  /** Whether it opened now: a part that hydrates binds its element after others did. */
  let opening = false
  let openWhenReleased = false
  const answerTimeout = new Timeout()

  const readSpace = (element: Element, name: 'scrollMarginTop' | 'scrollPaddingTop') =>
    Number.parseFloat(ownerWindow(element).getComputedStyle(element)[name]) || 0

  /** Where a scroll to the UnreadMarker goes, and where the end is; `null` without one. */
  const readMarker = (rows: VirtualizerHandle | null) => {
    if (!viewport) return null
    if (rows) {
      const index = rows.getKeys().indexOf(MESSAGE_THREAD_UNREAD_KEY)
      const metrics = index < 0 ? null : rows.getItemMetrics(index)
      const end = rows.readEnd()
      return metrics && end && { position: metrics.offset, end: end.target }
    }
    if (!marker?.isConnected) return null
    const top = marker.getBoundingClientRect().top - viewport.getBoundingClientRect().top
    const space = readSpace(viewport, 'scrollPaddingTop') + readSpace(marker, 'scrollMarginTop')
    return {
      position: viewport.scrollTop + top - viewport.clientTop - space,
      end: viewport.scrollHeight - viewport.clientHeight,
    }
  }

  const open = () => {
    const rows = virtual()
    if (opened || !viewport || (rows ? rows.getKeys().length : entries.size) === 0) return
    opened = 'end'
    opening = true
    queueMicrotask(() => {
      opening = false
    })
    const place = options.initialPosition === 'unread' ? readMarker(rows) : null
    // At the end the marker is in view too, and what comes next is followed.
    if (!place || place.position > place.end - 1) {
      if (!state.following) base.showEnd()
      return
    }
    opened = 'unread'
    // A conversation that is filled in later is not new either.
    base.resync()
    release(REASONS.initial)
    if (!state.following) {
      scrollToUnread()
      return
    }
    // A controlled `following` answers after this.
    openWhenReleased = true
    answerTimeout.start(0, () => {
      openWhenReleased = false
    })
  }

  // -------------------------------------------------------------------------------------------
  // Scrolling to a message

  const revealRow = (index: number, align: 'start' | 'auto', focus: boolean) => {
    const rows = virtual()
    const key = rows?.getKeys()[index]
    if (!rows || key === undefined) return
    rows.scrollToIndex(index, { align })
    mountFrame.cancel()
    if (!focus) return
    let frames = MOUNT_FRAMES
    const doc = ownerDocument(viewport)
    const before = activeElement(doc)
    const attempt = () => {
      const active = activeElement(doc)
      if (active !== before && active !== doc.body) return
      const entry = entryOfRow(key)
      if (entry) {
        entry.element.focus({ preventScroll: true })
      } else if (frames > 0) {
        frames -= 1
        mountFrame.request(attempt)
      }
    }
    attempt()
  }

  function scrollToMessage(messageId: string, { focus = false }: { focus?: boolean } = {}) {
    const rows = virtual()
    if (rows) {
      const keys = rows.getKeys()
      const keyed = keys.indexOf(getMessageThreadRowKey(messageId))
      const index = keyed === -1 ? keys.indexOf(messageId) : keyed
      if (index < 0) return
      release(REASONS.imperativeAction)
      revealRow(index, 'start', focus)
      return
    }
    for (const entry of entries.values()) {
      if (optionsOf(entry).messageId !== messageId) continue
      base.scrollToElement(entry.element)
      if (focus) entry.element.focus({ preventScroll: true })
      return
    }
  }

  function scrollToUnread() {
    const rows = virtual()
    if (rows) {
      const index = rows.getKeys().indexOf(MESSAGE_THREAD_UNREAD_KEY)
      if (index < 0) return
      release(REASONS.imperativeAction)
      revealRow(index, 'start', false)
    } else if (marker?.isConnected) {
      base.scrollToElement(marker)
    }
  }

  // -------------------------------------------------------------------------------------------
  // The current message and the focus

  let current: Entry | null = null
  /** The message the reader moved to; the newest one is current before. */
  let moved: Entry | null = null
  let focused: Entry | null = null

  const syncCurrent = () => {
    if (moved) moved = entries.get(moved.element) ?? null
    const next = moved ?? ordered?.[ordered.length - 1] ?? null
    if (next === current) return
    if (current) setMessageCurrent(current.instance, false)
    if (next) setMessageCurrent(next.instance, true)
    current = next
  }

  /** The page has the focus when the message that held it is gone: its neighbor takes it. */
  const restoreFocus = (previous: readonly Entry[]) => {
    const lost = focused
    if (!lost) return
    const stays = entries.has(lost.element)
    if (!stays) focused = null
    const doc = ownerDocument(viewport ?? lost.element)
    const active = activeElement(doc)
    if (active && active !== doc.body && active !== doc.documentElement) return
    // Without `moveBefore` an element that is moved loses the focus and says nothing of it.
    if (stays) {
      lost.element.focus({ preventScroll: true })
      return
    }
    const index = previous.indexOf(lost)
    const neighbor =
      index < 0
        ? undefined
        : (previous.slice(index + 1).find(isLeft(entries)) ??
          previous.slice(0, index).reverse().find(isLeft(entries)))
    ;(neighbor?.element ?? viewport)?.focus({ preventScroll: true })
  }

  // -------------------------------------------------------------------------------------------
  // What is new

  let switched: Entry | null = null
  /** Whether the replies of the branch before may go first and the ones of this one be loaded. */
  let reloads = false
  /** Whether they went, and what comes in their place has not. */
  let emptied = false
  const switchTimeout = new Timeout()
  /** The message whose replies just went: an element hears of its new branch after them. */
  let trimmed: Entry | undefined
  const trimTimeout = new Timeout()
  /** The rows a Virtualizer has not mounted yet since they arrived. */
  const arriving = new Set<string>()
  const arrivingTimeout = new Timeout()

  const waits = new Map<Entry, Timeout>()

  const stopWait = (entry: Entry) => {
    waits.get(entry)?.clear()
    waits.delete(entry)
  }

  const startWait = (entry: Entry) => {
    stopWait(entry)
    if (!isPending(entry) || !isAnnounced(optionsOf(entry))) return
    const timeout = new Timeout()
    waits.set(entry, timeout)
    timeout.start(options.announceDelay, () => {
      waits.delete(entry)
      if (!isPending(entry) || !isAnnounced(optionsOf(entry))) return
      base.announce(getMessageThreadReplying(options.labels, authorOf(entry)), true)
    })
  }

  const arrive = (entry: Entry) => {
    if (optionsOf(entry).own && options.followOwn && !state.following) base.scrollToEnd()
    // After Log's own microtask, so a wait is said after the messages of the same moment.
    queueMicrotask(() => {
      if (attached && entries.has(entry.element)) startWait(entry)
    })
  }

  /** Whether the messages that fill an empty place were written now: else they were loaded. */
  const isStart = (count: number, last: Entry | undefined, own: boolean) => {
    const pending = last !== undefined && isPending(last)
    return count === 1 ? !emptied || own || pending : count === 2 && pending
  }

  const readChange = <T extends Element | string>(
    previous: readonly T[],
    next: readonly T[],
    identify: (entry: Entry) => T | undefined,
    find: (each: T) => Entry | undefined,
    onAdded: (each: T) => void,
  ) => {
    const turn = switched && identify(switched)
    const replaced = turn != null && isMessageThreadTailReplaced(previous, next, turn)
    const last = next.length > 0 ? find(next[next.length - 1]) : undefined
    const count = next.length - (replaced ? next.indexOf(turn) + 1 : 0)
    const own = last !== undefined && Boolean(optionsOf(last).own)
    const fills = replaced ? emptied : previous.length === 0 && count > 0 && !cleared
    const started = fills && isStart(count, last, own)
    if (replaced) {
      emptied = reloads && count === 0
      if (!emptied) switched = null
      switchTimeout.clear()
    }
    if ((replaced || fills) && !started) {
      base.resync()
      return
    }
    if (next.length < previous.length && previous[next.length - 1] === next[next.length - 1]) {
      trimmed = last
      trimTimeout.start(0, () => {
        trimmed = undefined
      })
    }
    const { added, reset } = diffLogItems(previous, next)
    if (next.length === 0 && previous.length > 0) cleared = true
    const refilled = cleared && next.length > 0
    if (refilled) cleared = false
    if (!reset && !refilled) added.forEach(onAdded)
  }

  const dayTimeout = new Timeout()
  const readDay = () => {
    const now = Date.now()
    dayTimeout.start(QUARTER - (now % QUARTER), readDay)
    const { timeZone } = options
    if (
      state.now !== null &&
      getMessageThreadDay(now, timeZone) !== getMessageThreadDay(state.now, timeZone)
    ) {
      context.set('now' as never, now as never)
    }
  }

  const flush = () => {
    scheduled = false
    if (!attached) return
    const previous = ordered
    const added = Array.from(fresh)
    fresh.clear()
    const byElement = mergeInDocumentOrder(
      (previous ?? [])
        .filter((entry) => entries.get(entry.element) === entry && !added.includes(entry))
        .map((entry) => entry.element),
      added.map((entry) => entry.element),
    )
    ordered = byElement.map((element) => entries.get(element)!)
    const rows = virtual()
    if (rows) {
      for (const entry of added) {
        const key = rows.getRowKey(entry.element)
        if (key !== undefined && arriving.delete(key)) arrive(entry)
      }
    } else if (previous) {
      readChange<Element>(
        previous.map((entry) => entry.element),
        byElement,
        (entry) => entry.element,
        (element) => entries.get(element),
        (element) => arrive(entries.get(element)!),
      )
    }
    restoreFocus(previous ?? [])
    syncCurrent()
    open()
    readDay()
    check()
  }

  /** The app may have moved them since: that binds nothing again. */
  const sortMessages = () => {
    const elements = (ordered ?? []).map((entry) => entry.element)
    ordered = mergeInDocumentOrder([], elements).flatMap((each) => entries.get(each) ?? [])
  }

  const schedule = () => {
    if (scheduled) return
    scheduled = true
    queueMicrotask(flush)
  }

  // -------------------------------------------------------------------------------------------
  // The Virtualizer

  const entryOfRow = (key: string) => {
    const row = handle?.getRowElement(key)
    if (!row?.isConnected) return undefined
    return (
      entries.get(row) ?? Array.from(entries.values()).find((each) => row.contains(each.element))
    )
  }

  const connect = (inside: readonly VirtualizerHandle[]) => {
    const next = inside.find((each) => each.getScrollElement() === viewport) ?? null
    if (next === handle) return
    stopKeys?.()
    handle = next
    next?.keepTail(NEWEST_ROWS)
    stopKeys =
      next?.subscribeKeys((previous, keys) => {
        if (!virtual()) return
        readChange<string>(
          previous.filter(isMessageThreadMessageKey),
          keys.filter(isMessageThreadMessageKey),
          (entry) => handle?.getRowKey(entry.element),
          entryOfRow,
          (key) => {
            const entry = entryOfRow(key)
            if (entry) {
              arrive(entry)
              return
            }
            arriving.add(key)
            arrivingTimeout.start(SWITCH_WINDOW, () => arriving.clear())
          },
        )
        open()
      }) ?? null
    // One that mounts again starts at its end.
    if (next && opened === 'unread' && !state.following) {
      scrollToUnread()
      return
    }
    if (next && opened === 'end') opened = null
    open()
  }

  // -------------------------------------------------------------------------------------------
  // The warnings

  const warned = new Set<string>()
  const check = () => {
    if (process.env.NODE_ENV === 'production') return
    checkTimeout.start(0, () => {
      const warnings = getMessageThreadWarnings(
        (ordered ?? []).map((entry) => {
          const { messageId } = optionsOf(entry)
          const { authorElement, timeElement, bodyElement } = partsOf(entry)
          return {
            id: messageId,
            named: Boolean(
              authorElement || timeElement || entry.element.getAttribute('aria-label')?.trim(),
            ),
            body: bodyElement !== undefined,
            announced: isAnnounced(optionsOf(entry)),
          }
        }),
      )
      for (const message of warnings) {
        if (warned.has(message)) continue
        warned.add(message)
        warn(message)
      }
    })
  }

  return {
    ...base,
    attachRoot(...args) {
      attached = true
      // Before Log's own microtask is queued: it reads what this one decides.
      schedule()
      const detach = base.attachRoot(...args)
      const stopVisibility = addEventListener(ownerDocument(viewport), 'visibilitychange', readDay)
      let zone = options.timeZone
      const stop = instance.watch((tracker) => {
        const view = instance.view(tracker)
        const { timeZone } = view.options as MessageThreadOptions
        if (timeZone !== zone) {
          zone = timeZone
          readDay()
        }
        const { following } = view.state as unknown as MessageThreadView
        if (following || !openWhenReleased) return
        openWhenReleased = false
        scrollToUnread()
      })
      return () => {
        stop()
        stopVisibility()
        dayTimeout.clear()
        detach()
        attached = false
        ordered = null
        cleared = false
        openWhenReleased = false
        answerTimeout.clear()
        switched = null
        emptied = false
        focused = null
        for (const entry of Array.from(waits.keys())) stopWait(entry)
        arriving.clear()
        arrivingTimeout.clear()
        switchTimeout.clear()
        trimTimeout.clear()
        trimmed = undefined
        checkTimeout.clear()
        mountFrame.cancel()
      }
    },
    attachViewport(element) {
      viewport = element as HTMLElement
      // Before Log watches them: it hears of new rows after this did.
      const stop = watchVirtualizers(element, connect)
      const detach = base.attachViewport(element)
      open()
      return () => {
        stop()
        connect([])
        detach()
        viewport = null
      }
    },
    attachMessage(element, message) {
      const entry: Entry = { element: element as HTMLElement, instance: message }
      entries.set(element, entry)
      fresh.add(entry)
      schedule()
      const detach = base.attachItem(element, {
        el: element,
        get props() {
          const own = optionsOf(entry)
          return { pending: own.pending, announce: isAnnounced(own) }
        },
        watchProps(fn: () => void) {
          let first = true
          return message.watch((tracker) => {
            const view = message.view(tracker).options as unknown as MessageThreadMessageOptions
            void view.pending
            void view.announce
            void view.own
            if (!first) fn()
            first = false
          })
        },
      } as unknown as PartContext)
      let pending = isPending(entry)
      const stop = message.watch((tracker) => {
        const view = message.view(tracker).options as unknown as MessageThreadMessageOptions
        const was = pending
        pending = Boolean(view.pending)
        if (pending && !was && attached) startWait(entry)
        else if (!pending) stopWait(entry)
      })
      return () => {
        stop()
        stopWait(entry)
        entries.delete(element)
        fresh.delete(entry)
        schedule()
        detach()
      }
    },
    attachUnreadMarker(element) {
      marker = element as HTMLElement
      if (opening && opened === 'end') {
        opened = null
        open()
      }
      return () => {
        if (marker === element) marker = null
      }
    },
    messageFocusIn(element) {
      const entry = entries.get(element)
      if (!entry) return
      focused = entry
      moved = entry
      syncCurrent()
    },
    messageFocusOut(element) {
      // A message that is taken away loses the focus too: only one that stays was left.
      queueMicrotask(() => {
        if (focused?.element !== element || !element.isConnected) return
        if (!contains(element, activeElement(ownerDocument(element)))) focused = null
      })
    },
    messageKeyDown(event, element) {
      if (
        event.defaultPrevented ||
        event.altKey ||
        event.ctrlKey ||
        event.metaKey ||
        event.shiftKey ||
        getTarget(event) !== element
      ) {
        return
      }
      const rows = virtual()
      const row = rows?.getRowKey(element)
      if (rows && row !== undefined) {
        const keys = rows.getKeys()
        const messages = keys.filter(isMessageThreadMessageKey)
        const to = getMessageThreadKeyTarget(event.key, messages.indexOf(row), messages.length)
        if (to === null) return
        event.preventDefault()
        const index = keys.indexOf(messages[to])
        // A row above the view leaves the end, which would be written again as rows are measured.
        if (rows.getItemMetrics(index)!.offset < (rows.readEnd()?.position ?? 0)) {
          release(REASONS.scroll, event)
        }
        revealRow(index, 'auto', true)
        return
      }
      sortMessages()
      const shown = (ordered ?? []).filter(
        (entry) => entry.element === element || (entry.element.checkVisibility?.() ?? true),
      )
      const index = shown.findIndex((entry) => entry.element === element)
      const target = getMessageThreadKeyTarget(event.key, index, shown.length)
      if (target === null) return
      event.preventDefault()
      shown[target].element.focus()
    },
    branchSwitched(element, branch, count, added = false) {
      const entry = element && entries.get(element)
      if (!entry || !attached) return
      emptied = !added && (trimmed === entry || (emptied && switched === entry))
      switched = entry
      reloads = !added
      switchTimeout.clear()
      const rows = virtual()
      const key = rows?.getRowKey(entry.element)
      const last = rows
        ? rows.getKeys()[rows.getKeys().length - 1] === key
        : ordered?.[ordered.length - 1] === entry
      // With replies after it the switch waits for them to go; without, only for this commit.
      if (last && !emptied) {
        switchTimeout.start(SWITCH_WINDOW, () => {
          switched = null
        })
      }
      if (count > 1) base.announce(getMessageThreadBranchLabel(options.labels, branch, count))
    },
    scrollToMessage,
    scrollToUnread,
  }
}

// An instance that is destroyed and kept again builds its api again, while parts hold the first.
const apis = new WeakMap<AnyInstance, MessageThreadApi>()

const threadOf = (api: unknown) => api as MessageThreadApi

/**
 * MessageThread as a primitive: Log's Root, Viewport, Content, JumpToEnd and Status, whose Items are
 * the messages (`messageThreadMessagePrimitive`), with the DateSeparator and the UnreadMarker. A
 * message is announced as its Author's and its Body's text; one of the reader's own brings the view
 * back to the end; the replies another branch brings are neither counted nor announced.
 */
export const messageThreadPrimitive = /* @__PURE__ */ definePrimitive({
  name: 'message-thread',
  options: messageThreadOptions,
  uses: log.uses!,
  state: () => ({ unread: 0, atStart: false, now: null as number | null }),
  client: () => ({ now: Date.now() }),
  api: (context) => getOrCreate(apis, context.instance, () => createThreadApi(context as never)),
  slots: (slot) => {
    const { root, viewport, content, jumpToEnd, status } = log.slots!(slot as never)
    return {
      root,
      viewport: slot({
        ...viewport,
        props: {
          renderBeforeHydration: /* @__PURE__ */ opt.boolean({
            default: false,
            doc: 'Whether to render an inline script that scrolls to where the thread opens before React\nhydrates, so server-rendered HTML shows the right messages at once.',
          }),
        },
      } as typeof viewport),
      content,
      dateSeparator: slot({
        props: {
          key: /* @__PURE__ */ opt.value<string>({ internal: true }),
          date: /* @__PURE__ */ opt.value<Date | number>({
            required: true,
            doc: 'A moment of the day the messages below it were written on.',
          }),
          format: /* @__PURE__ */ opt.value<Intl.DateTimeFormatOptions>({
            doc: 'How the date is written. With it "Today" and "Yesterday" are not used.',
          }),
        },
      }),
      unreadMarker: slot({ bind: (el, part) => threadOf(part.api).attachUnreadMarker(el) }),
      jumpToEnd,
      status,
    }
  },
})

/** The element each part renders as (`scripts/ui/gen-parts.ts`). */
export const messageThreadTags = {
  root: 'div',
  viewport: 'div',
  content: 'div',
  dateSeparator: 'h3',
  unreadMarker: 'div',
  jumpToEnd: 'button',
  status: 'div',
} as const

/** JumpToEnd's text when the app gives it none. */
export const messageThreadJumpLabel = logJumpLabel

/** The UnreadMarker's text when the app gives it none. */
export const messageThreadUnreadLabel = (_: unknown, options: unknown) =>
  getMessageThreadLabels((options as MessageThreadOptions).labels).unreadMarker

interface DateProps {
  date: Date | number
  format?: Intl.DateTimeFormatOptions | undefined
}

const dateInput = (state: unknown, options: unknown, { date, format }: DateProps) => {
  const { locale, timeZone } = options as MessageThreadOptions
  return { date, format, locale, timeZone, now: (state as MessageThreadView).now }
}

/** What a DateSeparator holds when the app gives it nothing: a `<time>` with this text. */
export const messageThreadDate = (
  state: unknown,
  options: unknown,
  props: DateProps,
): MessageThreadDateText => getMessageThreadDate(dateInput(state, options, props))

// -----------------------------------------------------------------------------------------------
// The message

const messageOptions = /* @__PURE__ */ defineOptions({
  messageId: /* @__PURE__ */ opt.string({
    required: true,
    doc: 'What names the message to `scrollToMessage`. It is unique in the thread.',
  }),
  own: /* @__PURE__ */ opt.boolean({
    default: false,
    doc: 'Whether the reader wrote it. It brings the view back to the end when it is added.',
  }),
  pending: /* @__PURE__ */ opt.boolean({
    default: false,
    doc: 'Whether the message is still being written. It is announced once, when this turns `false`.',
  }),
  announce: /* @__PURE__ */ opt.boolean({
    doc: "Whether the message is announced. By default all but the reader's `own` are.",
  }),
  groupStart: /* @__PURE__ */ opt.boolean({
    default: true,
    doc: "Whether it is the first of its author's messages in a row. The Author of one that is not is\nhidden from sight and still names the message.",
  }),
  groupEnd: /* @__PURE__ */ opt.boolean({
    default: true,
    doc: "Whether it is the last of its author's messages in a row.",
  }),
  /** The enclosing MessageThread.Root's instance. */
  root: /* @__PURE__ */ opt.value<AnyInstance | undefined>({ internal: true }),
})

export type MessageThreadMessageOptions = ResolvedOptions<typeof messageOptions>

export interface MessageThreadMessageView {
  /** Whether the message is the thread's tab stop. */
  readonly current: boolean
  /** The message in the page: which of its parts there are is known from then on. */
  readonly element: Element | undefined
  readonly authorElement: Element | undefined
  readonly timeElement: Element | undefined
  readonly bodyElement: Element | undefined
}

type MessagePart = 'authorElement' | 'timeElement' | 'bodyElement'

export interface MessageThreadMessageApi {
  attachMessage(element: Element): () => void
  attachPart(part: MessagePart, element: Element): () => void
  setCurrent(current: boolean): void
}

const setMessageCurrent = (instance: AnyInstance, current: boolean) =>
  (instance.api as unknown as MessageThreadMessageApi).setCurrent(current)

const threadLink = (root: AnyInstance | undefined) =>
  ({
    ...linked<typeof messageThreadPrimitive>(),
    initial: root,
  }) as unknown as ReturnType<typeof linked<typeof messageThreadPrimitive>>

/**
 * A MessageThread.Message as a primitive: an `article` named by its Author and Time, a Log Item to
 * its Root, whose tab stop it is while `current`. Its Body is the only part that is announced.
 */
export const messageThreadMessagePrimitive = /* @__PURE__ */ definePrimitive({
  name: 'message-thread-message',
  options: messageOptions,
  state: (options) => ({
    root: threadLink(options.root),
    current: false,
    element: undefined as Element | undefined,
    authorElement: undefined as Element | undefined,
    timeElement: undefined as Element | undefined,
    bodyElement: undefined as Element | undefined,
  }),
  api: (context): MessageThreadMessageApi => {
    const { state } = context
    return {
      attachMessage(element) {
        context.set('element', element)
        const detach = threadOf(state.root?.instance.api)?.attachMessage(element, context.instance)
        return () => {
          detach?.()
          context.set('element', undefined)
        }
      },
      attachPart(part, element) {
        context.set(part, element)
        return () => {
          if (state[part] === element) context.set(part, undefined)
        }
      },
      setCurrent: (current) => context.set('current', current),
    }
  },
  slots: (slot) => ({
    root: slot({
      attrs: {
        // A server cannot tell which of the two there are: a missing one names nothing.
        'aria-labelledby': /* @__PURE__ */ ref(
          ['author', 'time'],
          undefined,
          (state) => !state.element || Boolean(state.authorElement && state.timeElement),
          (state) => (state.authorElement ?? state.timeElement)?.id || undefined,
        ),
        'aria-busy': (_, options) => (options.pending ? 'true' : undefined),
        tabindex: (state) => (state.current ? '0' : '-1'),
        'data-own': (_, options) => on(options.own),
        'data-pending': (_, options) => on(options.pending),
        'data-group-start': (_, options) => on(options.groupStart),
        'data-group-end': (_, options) => on(options.groupEnd),
      },
      on: {
        focusin: (_, part) => threadOf(part.state.root?.instance.api)?.messageFocusIn(part.el),
        focusout: (_, part) => threadOf(part.state.root?.instance.api)?.messageFocusOut(part.el),
        keydown: (event, part) =>
          threadOf(part.state.root?.instance.api)?.messageKeyDown(event, part.el),
      },
      bind: (el, part) => part.api.attachMessage(el),
      state: (_, options) => ({
        own: options.own,
        pending: options.pending,
        groupStart: options.groupStart,
        groupEnd: options.groupEnd,
      }),
    }),
    author: slot({
      attrs: { style: (_, options) => (options.groupStart ? undefined : visuallyHiddenCssText) },
      bind: (el, part) => part.api.attachPart('authorElement', el),
    }),
    time: slot({
      props: {
        date: /* @__PURE__ */ opt.value<Date | number>({
          required: true,
          doc: 'When the message was written.',
        }),
        format: /* @__PURE__ */ opt.value<Intl.DateTimeFormatOptions>({
          doc: 'How the time is written: the hour and the minute by default.',
        }),
      },
      attrs: {
        datetime: (state, _, props) =>
          state.root && messageThreadTime(state.root.state, state.root.options, props).dateTime,
      },
      bind: (el, part) => part.api.attachPart('timeElement', el),
    }),
    body: slot({ bind: (el, part) => part.api.attachPart('bodyElement', el) }),
  }),
})

export const messageThreadMessageTags = {
  root: 'article',
  author: 'span',
  time: 'time',
  body: 'div',
} as const

/** A Time's text when the app gives it none, from the Root's state and options. */
export const messageThreadTime = (
  state: unknown,
  options: unknown,
  props: DateProps,
): MessageThreadDateText => getMessageThreadTime(dateInput(state, options, props))

// -----------------------------------------------------------------------------------------------
// The branches

const branchesOptions = /* @__PURE__ */ defineOptions({
  branch: /* @__PURE__ */ opt.number({
    controlled: true,
    default: 0,
    reasons: [REASONS.previousPress, REASONS.nextPress],
    doc: 'The branch of the message that is shown, from 0.',
  }),
  branchCount: /* @__PURE__ */ opt.number({
    default: 1,
    doc: 'How many branches the message has. Nothing is rendered for one.',
  }),
  /** The enclosing MessageThread.Message's instance. */
  message: /* @__PURE__ */ opt.value<AnyInstance | undefined>({ internal: true }),
})

export type MessageThreadBranchesOptions = ResolvedOptions<typeof branchesOptions>

interface BranchesState {
  readonly branch: number
}

const shownBranch = (state: BranchesState, { branchCount }: MessageThreadBranchesOptions) =>
  clampMessageThreadBranch(state.branch, branchCount)

const isBranchEdge =
  (step: -1 | 1) => (state: BranchesState, options: MessageThreadBranchesOptions) =>
    step === -1 ? shownBranch(state, options) === 0 : state.branch >= options.branchCount - 1

const branchPressable = (slot: string, step: -1 | 1) =>
  pressable({
    slot,
    disabled: isBranchEdge(step),
    native: (_: unknown, props: { nativeButton?: boolean }) => props.nativeButton ?? true,
    focusableWhenDisabled: () => true,
  })

export interface MessageThreadBranchesApi {
  attachBranches(): () => void
  step(by: -1 | 1, event: Event, trigger: Element): void
}

type MessageLink = { readonly state: { readonly root: { readonly options: object } | undefined } }

const labelsOf = (state: { readonly message: unknown }) =>
  getMessageThreadLabels(
    (
      (state.message as MessageLink | undefined)?.state.root?.options as
        | MessageThreadOptions
        | undefined
    )?.labels,
  )

const branchButtonProps = () => ({
  nativeButton: /* @__PURE__ */ opt.boolean({
    default: true,
    doc: 'Whether the component renders a native `<button>` element when replacing it\nvia the `render` prop.\nSet to `false` if the rendered element is not a button (for example, `<div>`).',
  }),
})

/**
 * A MessageThread.Branches as a primitive: the group of a message's alternative replies, with the
 * buttons that step through them and the place among them. It says which branch is shown when that
 * changes, by a press or by the app, and tells the Root that what follows is not new.
 */
export const messageThreadBranchesPrimitive = /* @__PURE__ */ definePrimitive({
  name: 'message-thread-branches',
  options: branchesOptions,
  uses: [
    /* @__PURE__ */ branchPressable('previous', -1),
    /* @__PURE__ */ branchPressable('next', 1),
  ],
  state: (options) => {
    const given = options as MessageThreadBranchesOptions & { defaultBranch?: number | undefined }
    return {
      message: {
        ...linked<typeof messageThreadMessagePrimitive>(),
        initial: options.message,
      } as unknown as ReturnType<typeof linked<typeof messageThreadMessagePrimitive>>,
      /** What was shown before the group was in the page: it is not rendered for one branch. */
      first: { branch: given.branch ?? given.defaultBranch ?? 0, count: given.branchCount },
    }
  },
  api: (context): MessageThreadBranchesApi => {
    const { state, options, instance } = context
    let shown = state.first
    const thread = () =>
      threadOf(state.message?.state.root?.instance.api) as MessageThreadApi | undefined
    return {
      attachBranches() {
        return instance.watch((tracker) => {
          const view = instance.view(tracker)
          const flags = view.options as unknown as MessageThreadBranchesOptions
          const branch = shownBranch(view.state as unknown as BranchesState, flags)
          const count = flags.branchCount
          const before = shown
          shown = { branch, count }
          if (before.branch === branch && before.count === count) return
          thread()?.branchSwitched(
            state.message?.state.element,
            branch,
            count,
            count > before.count,
          )
        })
      },
      step(by, event, trigger) {
        const next = clampMessageThreadBranch(shownBranch(state, options) + by, options.branchCount)
        if (next === shownBranch(state, options)) return
        thread()?.keepElement(trigger)
        context.change('branch', next, {
          reason: by === -1 ? REASONS.previousPress : REASONS.nextPress,
          event,
          trigger,
        })
      },
    }
  },
  slots: (slot) => ({
    root: slot({
      attrs: { role: 'group', 'aria-label': (state) => labelsOf(state).branches || undefined },
      present: (_, options) => options.branchCount > 1,
      instant: true,
      bind: (_, part) => part.api.attachBranches(),
      state: (state, options) => ({
        branch: shownBranch(state, options),
        branchCount: options.branchCount,
      }),
    }),
    previous: slot({
      props: branchButtonProps(),
      attrs: {
        'aria-label': (state) => labelsOf(state).previousBranch || undefined,
        'data-disabled': (state, options) => on(isBranchEdge(-1)(state, options)),
      },
      press: (part, event) => part.api.step(-1, event, part.el),
      state: (state, options) => ({ disabled: isBranchEdge(-1)(state, options) }),
    }),
    next: slot({
      props: branchButtonProps(),
      attrs: {
        'aria-label': (state) => labelsOf(state).nextBranch || undefined,
        'data-disabled': (state, options) => on(isBranchEdge(1)(state, options)),
      },
      press: (part, event) => part.api.step(1, event, part.el),
      state: (state, options) => ({ disabled: isBranchEdge(1)(state, options) }),
    }),
    count: slot({
      state: (state, options) => ({
        branch: shownBranch(state, options),
        branchCount: options.branchCount,
      }),
    }),
  }),
})

export const messageThreadBranchesTags = {
  root: 'div',
  previous: 'button',
  next: 'button',
  count: 'span',
} as const

/** BranchCount's text when the app gives it none: "2 / 3". */
export const messageThreadBranchCount = (state: unknown, options: unknown) =>
  getMessageThreadBranchCount(
    (state as BranchesState).branch,
    (options as MessageThreadBranchesOptions).branchCount,
  )

const MESSAGE = messageThreadMessagePrimitive
const BRANCHES = messageThreadBranchesPrimitive

const FOLLOWING = { 'data-following': 'Present while the thread stays at its end.' }
const EDGE = { 'data-disabled': 'Present when there is no branch further on.' }

/** The text of the docs data (`scripts/ui/docs/primitive.ts`): what the descriptors cannot hold. */
export const messageThreadDocs = {
  component: 'MessageThread',
  source: 'packages/ui-dom/src/message-thread.ts',
  parts: {
    Root: {
      slot: 'root',
      export: 'MessageThreadRoot',
      description:
        'Groups the parts of a conversation: messages that are added at the end, by the reader and by\nothers. Renders a `<div>` element.',
      options: true,
      props: {
        defaultFollowing: {
          description:
            'Whether the thread stays at its end when the component is initially rendered.',
        },
        onFollowingChange: {
          type: '((following: boolean, eventDetails: MessageThreadRootFollowingChangeEventDetails) => void)',
          description:
            'Event handler called when the thread follows its end or is released from it.',
        },
        announce: { type: 'MessageThreadAnnounce' },
        initialPosition: { type: 'MessageThreadInitialPosition' },
        labels: { type: 'Partial<MessageThreadLabels>' },
        actionsRef: { type: 'React.RefObject<MessageThreadRootActions | null>' },
      },
      attributes: {
        ...FOLLOWING,
        'data-unread': 'Present while there are messages that arrived after the end was released.',
      },
    },
    Viewport: {
      slot: 'viewport',
      export: 'MessageThreadViewport',
      description:
        'The scroll container, focusable and with the `log` role. Name it with `aria-label` or\n`aria-labelledby`. Renders a `<div>` element.',
      attributes: {
        ...FOLLOWING,
        'data-at-start': 'Present while the thread is scrolled to its start.',
      },
    },
    Content: {
      slot: 'content',
      export: 'MessageThreadContent',
      description:
        'The box that holds the messages and grows with them.\nRenders a `<div>` element.',
    },
    Message: {
      slot: 'root',
      primitive: MESSAGE,
      export: 'MessageThreadMessage',
      description:
        'One message, named by its Author and Time. The arrow keys, Home and End move between the\nmessages while one has focus. Renders an `<article>` element.',
      options: true,
      attributes: {
        'data-own': 'Present when the reader wrote the message.',
        'data-pending': 'Present while the message is still being written.',
        'data-group-start': "Present on the first of an author's messages in a row.",
        'data-group-end': "Present on the last of an author's messages in a row.",
      },
    },
    Author: {
      slot: 'author',
      primitive: MESSAGE,
      export: 'MessageThreadAuthor',
      description:
        'Who wrote the message. It names the message, and is hidden from sight only in one that\ncontinues a group. Renders a `<span>` element.',
    },
    Time: {
      slot: 'time',
      primitive: MESSAGE,
      export: 'MessageThreadTime',
      description:
        'When the message was written. It names the message with its Author; without children it writes\nthe `date`. Renders a `<time>` element.',
      props: { date: { type: 'Date | number' }, format: { type: 'Intl.DateTimeFormatOptions' } },
    },
    Body: {
      slot: 'body',
      primitive: MESSAGE,
      export: 'MessageThreadBody',
      description:
        'What the message says: the only part of it that is announced. Elements inside it with\n`data-log-ignore` are left out. Renders a `<div>` element.',
    },
    DateSeparator: {
      slot: 'dateSeparator',
      export: 'MessageThreadDateSeparator',
      description:
        'The heading of a day. Without children it writes the `date` in a `<time>`. Use `render` for\nanother heading level. Renders an `<h3>` element.',
      props: { date: { type: 'Date | number' }, format: { type: 'Intl.DateTimeFormatOptions' } },
    },
    UnreadMarker: {
      slot: 'unreadMarker',
      export: 'MessageThreadUnreadMarker',
      description:
        'Marks the first unread message, before which it is placed. The thread opens at it.\nRenders a `<div>` element.',
    },
    Branches: {
      slot: 'root',
      primitive: BRANCHES,
      export: 'MessageThreadBranches',
      description:
        "Groups the controls of a message's alternative replies. Nothing is rendered for one.\nRenders a `<div>` element.",
      options: true,
      props: {
        defaultBranch: {
          description: 'The branch that is shown when the component is initially rendered, from 0.',
        },
        onBranchChange: {
          type: '((branch: number, eventDetails: MessageThreadBranchesChangeEventDetails) => void)',
          description: 'Event handler called when another branch is asked for.',
        },
      },
    },
    BranchPrevious: {
      slot: 'previous',
      primitive: BRANCHES,
      export: 'MessageThreadBranchPrevious',
      description: 'Shows the branch before.\nRenders a `<button>` element.',
      attributes: EDGE,
    },
    BranchNext: {
      slot: 'next',
      primitive: BRANCHES,
      export: 'MessageThreadBranchNext',
      description: 'Shows the branch after.\nRenders a `<button>` element.',
      attributes: EDGE,
    },
    BranchCount: {
      slot: 'count',
      primitive: BRANCHES,
      export: 'MessageThreadBranchCount',
      description:
        'The place of the branch shown among all of them; "2 / 3" without children.\nRenders a `<span>` element.',
    },
    JumpToEnd: {
      slot: 'jumpToEnd',
      export: 'MessageThreadJumpToEnd',
      description:
        'Scrolls to the end, follows it again and moves focus to the Viewport. Rendered only while the\nend is not followed; without children it says how many messages are new.\nRenders a `<button>` element.',
      attributes: { 'data-count': 'The number of new messages, while there are any.' },
    },
    Status: {
      slot: 'status',
      export: 'MessageThreadStatus',
      description:
        'The visually hidden live region new messages are announced in. Place it last in the Root.\nRenders a `<div>` element.',
    },
  },
}

const DAY = Date.UTC(2026, 0, 5, 9, 30)

const message = (
  messageId: string,
  author: string,
  text: string,
  props: Readonly<Record<string, unknown>> = {},
  children: PartNode[] = [],
): PartNode => ({
  part: 'Message',
  props: { messageId, ...props },
  children: [
    { part: 'Author', children: [author] },
    { part: 'Time', props: { date: DAY } },
    { part: 'Body', children: [text] },
    ...children,
  ],
})

export const messageThreadTree: PartTree = {
  component: 'MessageThread',
  root: {
    part: 'Root',
    options: true,
    props: { locale: 'en-US', timeZone: 'UTC' },
    children: [
      {
        part: 'Viewport',
        props: { 'aria-label': 'Conversation', style: { height: 200, overflow: 'auto' } },
        bind: { renderBeforeHydration: 'renderBeforeHydration' },
        children: [
          {
            part: 'Content',
            children: [
              { part: 'DateSeparator', props: { date: DAY } },
              message('a', 'Ada', 'Is the report ready?', { own: true, groupEnd: false }),
              message('b', 'Ada', 'The one of Monday.', { own: true, groupStart: false }),
              { part: 'UnreadMarker' },
              message('c', 'Grace', 'It is.', {}, [
                {
                  part: 'Branches',
                  props: { defaultBranch: 1, branchCount: 3 },
                  children: [
                    { part: 'BranchPrevious', children: ['<'] },
                    { part: 'BranchCount' },
                    { part: 'BranchNext', children: ['>'] },
                  ],
                },
              ]),
              message('d', 'Grace', 'Sending', { pending: true }),
            ],
          },
        ],
      },
      { part: 'JumpToEnd' },
      { part: 'Status' },
    ],
  },
}
