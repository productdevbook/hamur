import {
  messageThreadBranchCount,
  messageThreadBranchesPrimitive,
  messageThreadBranchesTags,
  messageThreadDate,
  messageThreadJumpLabel,
  messageThreadMessagePrimitive,
  messageThreadMessageTags,
  messageThreadPrimitive,
  messageThreadTags,
  messageThreadTime,
  messageThreadUnreadLabel,
} from '@hamur/ui-dom/message-thread'
import { instanceOf, keyOf, provideInstance } from '../internals/composite'
import { defineParts } from '../internals/primitive'
import type { Elements, PartHooks } from '../internals/primitive'
import { fallbackText } from '../internals/text'

export { getMessageThreadRowKey, getMessageThreadRows } from '@hamur/ui-core'
export type { MessageThreadRow, MessageThreadRowsOptions } from '@hamur/ui-core'

type DateHost = HTMLElement & { date: Date | number; format?: Intl.DateTimeFormatOptions }

const dateOf = (host: HTMLElement) => {
  const { date, format } = host as DateHost
  return { date, format }
}

const provides: PartHooks = { bind: (_, instance, { host }) => provideInstance(host, instance) }

/** A `<time>` of the day while the author wrote no content in the DateSeparator. */
const dayHeading: PartHooks = {
  rebind: true,
  attrs: (attrs) => ({ role: 'heading', 'aria-level': '3', ...attrs }),
  options: (host) => ({ key: keyOf(host) }),
  bind(element, instance, { host }) {
    const time = element.ownerDocument.createElement('time')
    const place = () => {
      if ([...element.childNodes].some((child) => child !== time)) time.remove()
      else if (time.parentNode !== element) element.append(time)
    }
    place()
    const observer = new MutationObserver(place)
    observer.observe(element, { childList: true })
    const stop = instance.watch((tracker) => {
      const { state, options } = instance.view(tracker)
      const { dateTime, text } = messageThreadDate(state, options, dateOf(host))
      if (dateTime) time.setAttribute('datetime', dateTime)
      else time.removeAttribute('datetime')
      if (time.textContent !== text) time.textContent = text
    })
    return () => {
      stop()
      observer.disconnect()
      time.remove()
    }
  },
}

const root: Elements<typeof messageThreadPrimitive, typeof messageThreadTags> = defineParts(
  messageThreadPrimitive,
  messageThreadTags,
  {
    parts: {
      root: provides,
      dateSeparator: dayHeading,
      unreadMarker: fallbackText((view) => messageThreadUnreadLabel(view.state, view.options)),
      jumpToEnd: fallbackText((view) => messageThreadJumpLabel(view.state, view.options)),
    },
  },
)

// Each Message is an instance of its own, and so is each Branches.
const message: Elements<typeof messageThreadMessagePrimitive, typeof messageThreadMessageTags> =
  defineParts(messageThreadMessagePrimitive, messageThreadMessageTags, {
    names: { root: 'hamur-message-thread-message', parts: 'hamur-message-thread' },
    parts: {
      root: {
        ...provides,
        attrs: (attrs) => ({ role: 'article', ...attrs }),
        options: (host) => ({ root: instanceOf(host, 'message-thread') }),
      },
      time: {
        rebind: true,
        ...fallbackText((view, host) => {
          const thread = (view as { state: { root?: { state: unknown; options: unknown } } }).state
            .root
          return thread ? messageThreadTime(thread.state, thread.options, dateOf(host)).text : null
        }),
      },
    },
  })

const branches: Elements<typeof messageThreadBranchesPrimitive, typeof messageThreadBranchesTags> =
  defineParts(messageThreadBranchesPrimitive, messageThreadBranchesTags, {
    names: { root: 'hamur-message-thread-branches', parts: 'hamur-message-thread-branch' },
    parts: {
      root: {
        ...provides,
        options: (host) => ({ message: instanceOf(host, 'message-thread-message') }),
      },
      count: fallbackText((view) => messageThreadBranchCount(view.state, view.options)),
    },
  })

/**
 * A conversation: `<hamur-message-thread>` and its parts. The Viewport is the scroll container;
 * name it with `aria-label` or `aria-labelledby`. BranchPrevious and BranchNext wrap your
 * `<button>`.
 */
export const MessageThread = {
  Root: root.Root,
  Viewport: root.Viewport,
  Content: root.Content,
  Message: message.Root,
  Author: message.Author,
  Time: message.Time,
  Body: message.Body,
  DateSeparator: root.DateSeparator,
  UnreadMarker: root.UnreadMarker,
  Branches: branches.Root,
  BranchPrevious: branches.Previous,
  BranchNext: branches.Next,
  BranchCount: branches.Count,
  JumpToEnd: root.JumpToEnd,
  Status: root.Status,
}
