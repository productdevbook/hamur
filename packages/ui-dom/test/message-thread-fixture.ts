import type { AnyInstance } from '@hamur/ui-core'
import type { loadKernel } from '../../ui-core/test/primitive/kernel'
import type { MessageThreadApi } from '../src/message-thread'
import { bindPart } from '../src/primitive'
import { mount } from './primitive/mount'

type Kernel = Awaited<ReturnType<typeof loadKernel>>
type Thread = typeof import('../src/message-thread')
type Props = Record<string, unknown>

export const DATE = Date.UTC(2026, 0, 5, 9, 30)

export interface MessageGiven extends Props {
  author?: string | null
  time?: boolean
  text?: string | null
  height?: number
  /** Where it goes: the element it is placed before. */
  before?: Element | null
  /** The options of its Branches. */
  branches?: Props
}

/** Writes a part's attributes into an element, as a renderer does. */
export function writePart(
  instance: AnyInstance,
  slot: string,
  element: Element,
  props: Props = {},
) {
  const handle = instance.part(slot as never, props)
  const unregister = handle.register(element.id || undefined)
  const stop = handle.watch(
    () => props,
    (result) => {
      for (const [name, value] of Object.entries(result.attrs)) {
        if (value === undefined) element.removeAttribute(name)
        else element.setAttribute(name, value)
      }
    },
  )
  return () => {
    stop()
    unregister()
  }
}

/** A MessageThread over the DOM: the parts in the order a renderer binds them, children first. */
export function renderThread(
  k: Kernel,
  thread: Thread,
  {
    options = {} as Props,
    messages = [] as MessageGiven[],
    /** The id of the message the UnreadMarker is placed before. */
    unreadId = undefined as string | undefined,
    style = '',
    wrap = undefined as ((viewport: HTMLElement) => void) | undefined,
  } = {},
) {
  const instance = k.kernel.createInstance(thread.messageThreadPrimitive, {
    host: k.testHost.host(),
    options: { locale: 'en-US', timeZone: 'UTC', ...options },
  }) as unknown as AnyInstance
  const cleanups: (() => void)[] = []
  const root = document.createElement('div')
  const viewport = document.createElement('div')
  viewport.setAttribute('aria-label', 'Conversation')
  viewport.style.cssText = `height:200px;width:300px;overflow:auto;${style}`
  const content = document.createElement('div')
  viewport.append(content)
  root.append(viewport)
  document.body.append(root)

  const message = (messageId: string, given: MessageGiven = {}) => {
    const {
      author = 'Grace',
      time = true,
      text = `Text ${messageId}`,
      height,
      before = null,
      branches: branchOptions,
      ...rest
    } = given
    let current: Props = { messageId, root: instance, ...rest }
    const made = k.kernel.createInstance(thread.messageThreadMessagePrimitive, {
      host: k.testHost.host(),
      options: current as never,
    }) as unknown as AnyInstance
    const element = document.createElement('article')
    element.id = `m-${messageId}`
    if (height !== undefined) element.style.cssText = `height:${height}px;overflow:hidden`
    const stops: (() => void)[] = []
    const child = (slot: string, tag: string, value: string, props: Props = {}) => {
      const part = document.createElement(tag)
      part.id = `${element.id}-${slot}`
      part.textContent = value
      element.append(part)
      stops.push(writePart(made, slot, part, props), bindPart(made, slot, part, props))
      return part
    }
    const authorElement = author === null ? undefined : child('author', 'span', author)
    if (time) child('time', 'time', '9:30 AM', { date: DATE })
    const body = text === null ? undefined : child('body', 'div', text)
    const actions = document.createElement('button')
    actions.textContent = 'Copy'
    element.append(actions)

    let shown: Props = { ...branchOptions, message: made }
    const branches =
      branchOptions &&
      (k.kernel.createInstance(thread.messageThreadBranchesPrimitive, {
        host: k.testHost.host(),
        options: shown as never,
      }) as unknown as AnyInstance)
    let group: ReturnType<typeof mount> | undefined
    let previous: ReturnType<typeof mount> | undefined
    let next: ReturnType<typeof mount> | undefined
    const prefix = { props: {} }
    content.insertBefore(element, before)
    if (branches) {
      group = mount(branches, 'root', { tag: 'div', container: () => element, ...prefix })
      previous = mount(branches, 'previous', { tag: 'button', container: () => group!.element })
      next = mount(branches, 'next', { tag: 'button', container: () => group!.element })
      stops.push(group.unmount, previous.unmount, next.unmount)
    }
    stops.push(writePart(made, 'root', element), bindPart(made, 'root', element, {}))
    let there = true
    const remove = () => {
      if (!there) return
      there = false
      for (const stop of stops.reverse()) stop()
      element.remove()
    }
    cleanups.push(remove)
    return {
      element,
      author: authorElement,
      body: body as HTMLElement,
      actions,
      instance: made,
      branches,
      group: group?.element,
      previous: previous?.element as HTMLButtonElement,
      next: next?.element as HTMLButtonElement,
      update(props: Props) {
        current = { ...current, ...props }
        made.update(current as never)
      },
      updateBranches(props: Props) {
        shown = { ...shown, ...props }
        branches!.update(shown as never)
      },
      remove,
    }
  }
  const marker = (before: Element | null) => {
    const element = document.createElement('div')
    element.textContent = 'New messages'
    content.insertBefore(element, before)
    const stops = [
      writePart(instance, 'unreadMarker', element),
      bindPart(instance, 'unreadMarker', element, {}),
    ]
    cleanups.push(() => stops.forEach((stop) => stop()))
    return element
  }

  const initial = messages.map((given, index) =>
    message((given.messageId as string | undefined) ?? `${index}`, given),
  )
  const first = initial.find((each) => each.element.id === `m-${unreadId}`)
  const unread = first && marker(first.element)
  wrap?.(viewport)
  cleanups.push(
    writePart(instance, 'viewport', viewport),
    writePart(instance, 'root', root),
    bindPart(instance, 'content', content, {}),
    bindPart(instance, 'viewport', viewport, {}),
  )
  const jump = mount(instance, 'jumpToEnd', { tag: 'button', container: () => root })
  const region = mount(instance, 'status', { tag: 'div', container: () => root })
  cleanups.push(jump.unmount, region.unmount, bindPart(instance, 'root', root, {}))

  return {
    instance,
    api: instance.api as unknown as MessageThreadApi,
    state: instance.state as unknown as { following: boolean; unread: number; now: number | null },
    root,
    viewport,
    content,
    jump: jump.element as HTMLButtonElement,
    region: region.element,
    messages: initial,
    message,
    marker,
    unread,
    distance: () => viewport.scrollHeight - viewport.clientHeight - viewport.scrollTop,
    said: () => Array.from(region.element.children, (each) => each.textContent),
    unmount() {
      for (const cleanup of cleanups.splice(0).reverse()) cleanup()
      root.remove()
    },
  }
}
