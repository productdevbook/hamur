import { DestroyRef, ElementRef, Renderer2, effect, inject, untracked } from '@angular/core'
import { getMessageThreadPrehydrationScript } from '@hamur/ui-dom/message-thread-prehydration'
import {
  messageThreadBranchCount,
  messageThreadBranchesPrimitive,
  messageThreadDate,
  messageThreadJumpLabel,
  messageThreadMessagePrimitive,
  messageThreadPrimitive,
  messageThreadTime,
  messageThreadUnreadLabel,
} from '@hamur/ui-dom/message-thread'
import type { MessageThreadActions, MessageThreadApi } from '@hamur/ui-dom/message-thread'
import { useContent } from '../internals/content'
import { newKey } from '../internals/ids'
import { injectModel } from '../internals/instanceModel'
import { usePrehydrationScript } from '../internals/prehydration'
import { derived, injectRoot, instanceOf } from '../internals/primitive'
import type { PartHooks, Root } from '../internals/primitive'
import { injectSsrState, markAdded } from '../internals/ssr'

interface Owner {
  [member: string]: any
}

const injectHost = () => inject<ElementRef<HTMLElement>>(ElementRef).nativeElement

/** `scrollToEnd()`, `scrollToMessage()` and `scrollToUnread()`, as `actionsRef` gives them. */
export function injectMessageThreadActions(): MessageThreadActions {
  const root = injectRoot(messageThreadPrimitive)
  const api = () => instanceOf(root).api as unknown as MessageThreadApi
  return {
    scrollToEnd: () => api().scrollToEnd(),
    scrollToMessage: (messageId, options) => api().scrollToMessage(messageId, options),
    scrollToUnread: () => api().scrollToUnread(),
  }
}

/** The Viewport; its prehydration script is the next sibling on the server, kept by the hydrating render. */
export function injectMessageThreadViewport(owner: Owner): PartHooks {
  const host = injectHost()
  const root = injectRoot(messageThreadPrimitive)
  const ssr = injectSsrState()
  usePrehydrationScript(
    host,
    () =>
      getMessageThreadPrehydrationScript(
        (instanceOf(root).options as { initialPosition: 'unread' | 'end' }).initialPosition,
      ),
    () => owner.renderBeforeHydration(),
  )
  if (!ssr.server) {
    // The render that hydrates keeps the server's script.
    const restore = effect(() => {
      restore.destroy()
      if (!untracked(owner.renderBeforeHydration)) return
      const script = host.parentNode ? ssr.takeServerScript(host.parentNode) : null
      if (script && host.parentNode) host.parentNode.insertBefore(script, host.nextSibling)
    })
  }
  return {}
}

/** A date or a time of the Root's instance, for the part whose inputs `owner` holds. */
const injectDate = (root: Root, owner: Owner, read: typeof messageThreadDate) =>
  derived(root, (instance, tracker) => {
    const { state, options } = instance.view(tracker) as { state: unknown; options: unknown }
    return read(state, options, { date: owner.date(), format: owner.format() })
  })

/** The DateSeparator: a `<time>` of its day unless the template gave it content; keyed by its own id. */
export function injectMessageThreadDateSeparator(owner: Owner): PartHooks {
  const host = injectHost()
  const renderer = inject(Renderer2)
  const day = injectDate(injectRoot(messageThreadPrimitive), owner, messageThreadDate)
  const taken = injectSsrState().adopt<HTMLElement>(host, 'time')
  let managed: boolean | undefined
  let time: HTMLElement | undefined
  effect(() => {
    const { dateTime, text } = day().value
    untracked(() => {
      if (!(managed ??= host.childNodes.length === 0)) return
      time ??= markAdded(taken ?? (renderer.createElement('time') as HTMLElement))
      if (dateTime) time.setAttribute('datetime', dateTime)
      else time.removeAttribute('datetime')
      if (time.textContent !== text) time.textContent = text
      if (time.parentNode !== host) host.append(time)
    })
  })
  inject(DestroyRef).onDestroy(() => time?.remove())
  const key = newKey()
  return { props: () => ({ key }) }
}

/** A part's text unless the template gave it content. */
function injectDefaultText(getText: () => string) {
  const host = injectHost()
  let managed: boolean | undefined
  useContent(host, getText, () => (managed ??= host.childNodes.length === 0))
}

export function injectMessageThreadUnreadMarker(_owner: Owner): PartHooks {
  const label = injectModel(injectRoot(messageThreadPrimitive), messageThreadUnreadLabel)
  injectDefaultText(() => label().value)
  return {}
}

export function injectMessageThreadJumpToEnd(_owner: Owner): PartHooks {
  const label = injectModel(injectRoot(messageThreadPrimitive), messageThreadJumpLabel)
  injectDefaultText(() => label().value)
  return {}
}

/** A Message is an instance of its own, linked to the thread's. */
export function injectMessageThreadMessage(_owner: Owner): PartHooks {
  const root = injectRoot(messageThreadPrimitive)
  return { options: () => ({ root: instanceOf(root) }) }
}

export function injectMessageThreadTime(owner: Owner): PartHooks {
  const time = injectDate(injectRoot(messageThreadPrimitive), owner, messageThreadTime)
  injectDefaultText(() => time().value.text)
  return {}
}

/** A Branches is an instance of its own, linked to its message's. */
export function injectMessageThreadBranches(_owner: Owner): PartHooks {
  const message = injectRoot(messageThreadMessagePrimitive)
  return { options: () => ({ message: instanceOf(message) }) }
}

export function injectMessageThreadBranchCount(_owner: Owner): PartHooks {
  const count = injectModel(injectRoot(messageThreadBranchesPrimitive), messageThreadBranchCount)
  injectDefaultText(() => count().value)
  return {}
}
