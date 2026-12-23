// @vitest-environment jsdom
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { loadKernel } from '../../../ui-core/test/primitive/kernel'
import { DATE, renderThread } from '../message-thread-fixture'
import type { MessageGiven } from '../message-thread-fixture'

const isJSDOM = /jsdom/.test(navigator.userAgent)

const microtasks = async () => {
  for (let index = 0; index < 8; index += 1) await Promise.resolve()
}

const two: MessageGiven[] = [{ author: 'Ada' }, {}]

describe.skipIf(!isJSDOM)('messageThreadPrimitive', () => {
  let k: Awaited<ReturnType<typeof loadKernel>>
  let thread: typeof import('../../src/message-thread')
  let unmount: (() => void) | undefined
  let warn: ReturnType<typeof vi.spyOn>
  beforeAll(async () => {
    k = await loadKernel()
    thread = await import('../../src/message-thread')
  })
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'], now: DATE })
    warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
  })
  afterEach(() => {
    unmount?.()
    unmount = undefined
    document.body.innerHTML = ''
    vi.useRealTimers()
    vi.restoreAllMocks()
  })
  const render = async (given: Parameters<typeof renderThread>[2] = {}) => {
    const rendered = renderThread(k, thread, { messages: two, ...given })
    unmount = rendered.unmount
    await microtasks()
    return rendered
  }
  const announced = async (delay = 1000) => {
    await microtasks()
    vi.advanceTimersByTime(delay)
  }
  const press = (element: Element, key: string, init: KeyboardEventInit = {}) =>
    element.dispatchEvent(
      new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init }),
    )

  describe('attributes', () => {
    it('keeps the log and names each message by its author and time', async () => {
      const { viewport, messages, root } = await render()
      expect(viewport.getAttribute('role')).toBe('log')
      expect(viewport.getAttribute('aria-live')).toBe('off')
      expect(root.getAttribute('data-slot')).toBe('message-thread')
      const [{ element }] = messages
      expect(element.getAttribute('aria-labelledby')).toBe('m-0-author m-0-time')
      expect(element.getAttribute('data-slot')).toBe('message-thread-message')
      expect(element.querySelector('time')!.getAttribute('datetime')).toBe(
        '2026-01-05T09:30:00.000Z',
      )
    })

    it('names a message by the part it has', async () => {
      const { message } = await render()
      expect(message('a', { time: false }).element.getAttribute('aria-labelledby')).toBe(
        'm-a-author',
      )
      expect(message('b', { author: null }).element.getAttribute('aria-labelledby')).toBe(
        'm-b-time',
      )
    })

    it('hides the author of a continuation from sight and keeps it in the name', async () => {
      const { message } = await render()
      const first = message('a', { groupEnd: false })
      const second = message('b', { groupStart: false })
      expect(first.author!.style.position).toBe('')
      expect(second.author!.style.position).toBe('absolute')
      expect(second.element.getAttribute('aria-labelledby')).toBe('m-b-author m-b-time')
      expect(first.element.hasAttribute('data-group-start')).toBe(true)
      expect(first.element.hasAttribute('data-group-end')).toBe(false)
      expect(second.element.hasAttribute('data-group-start')).toBe(false)
      expect(second.element.hasAttribute('data-group-end')).toBe(true)
    })

    it('marks an own and a pending message', async () => {
      const { message } = await render()
      const { element, update } = message('a', { own: true, pending: true })
      expect(element.hasAttribute('data-own')).toBe(true)
      expect(element.getAttribute('aria-busy')).toBe('true')
      update({ pending: false })
      expect(element.hasAttribute('aria-busy')).toBe(false)
      expect(element.hasAttribute('data-pending')).toBe(false)
    })
  })

  describe('announcements', () => {
    it('says the author and the body of a new message, and nothing else of it', async () => {
      const { message, said } = await render()
      const { body } = message('a', { branches: { branchCount: 2 } })
      body.innerHTML = 'Done.<div data-log-ignore>Thinking</div>'
      await announced()
      expect(said()).toEqual(['Grace: Done.'])
    })

    it('is silent for the first, the own and the older messages', async () => {
      const { message, messages, said } = await render()
      message('own', { own: true })
      message('older', { before: messages[0].element })
      await announced()
      expect(said()).toEqual([])
    })

    it.each([
      { name: 'several', loaded: [{}, {}, { own: true }] },
      { name: 'one that is still written after others', loaded: [{}, {}, { pending: true }] },
    ])('is silent for a conversation loaded into an empty thread: $name', async ({ loaded }) => {
      const { message, said } = await render({ messages: [] })
      loaded.forEach((given, index) => message(`${index}`, given))
      await announced()
      expect(said()).toEqual([])
      message('new')
      await announced()
      expect(said()).toEqual(['Grace: Text new'])
    })

    it.each([
      { name: 'a message', sent: [{}], expected: 'Grace: Text 0' },
      {
        name: 'a reply to an own one',
        sent: [{ own: true }, { pending: true }],
        expected: 'Grace is replying',
      },
    ])('says $name that starts an empty thread', async ({ sent, expected }) => {
      const { message, said } = await render({ messages: [] })
      sent.forEach((given, index) => message(`${index}`, given))
      await announced()
      expect(said()).toEqual([expected])
    })

    it('says an own message that asks for it', async () => {
      const { message, said } = await render()
      message('own', { author: 'Ada', own: true, announce: true })
      await announced()
      expect(said()).toEqual(['Ada: Text own'])
    })

    it('says once that an author is replying, and the reply once when it is done', async () => {
      const { message, said } = await render()
      const reply = message('a', { pending: true, text: 'Do' })
      await microtasks()
      vi.advanceTimersByTime(999)
      expect(said()).toEqual([])
      vi.advanceTimersByTime(1)
      expect(said()).toEqual(['Grace is replying'])
      vi.advanceTimersByTime(7000)
      await announced(5000)
      expect(said()).toEqual([])
      reply.body.textContent = 'Done'
      reply.update({ pending: false })
      await announced()
      expect(said()).toEqual(['Grace: Done'])
      vi.advanceTimersByTime(7000)
      await announced(5000)
      expect(said()).toEqual([])
    })

    it('says no wait for a reply that is done before the delay', async () => {
      const { message, said } = await render()
      const reply = message('a', { pending: true })
      await microtasks()
      vi.advanceTimersByTime(500)
      reply.update({ pending: false })
      vi.advanceTimersByTime(500)
      expect(said()).toEqual([])
      vi.advanceTimersByTime(500)
      expect(said()).toEqual(['Grace: Text a'])
    })

    it('says a message and a wait of the same moment both', async () => {
      const { message, said } = await render()
      message('a', { author: 'Linus' })
      message('b', { pending: true })
      await announced()
      expect(said()).toEqual(['Linus: Text a', 'Grace is replying'])
    })

    it.each([
      { name: 'a first message', add: false, props: {}, options: {} },
      { name: 'an own message', add: true, props: { own: true }, options: {} },
      { name: 'an empty label', add: true, props: {}, options: { labels: { replying: '' } } },
      { name: '`announce="off"`', add: true, props: {}, options: { announce: 'off' } },
    ])('says no wait for $name', async ({ add, props, options }) => {
      const pending = { pending: true, ...props }
      const { message, said } = await render({ options, messages: add ? two : [{}, pending] })
      if (add) message('a', pending)
      await announced()
      expect(said()).toEqual([])
    })
  })

  describe('an own message', () => {
    it.each([
      { name: 'follows again', followOwn: true, own: true, following: true, unread: 0 },
      {
        name: 'does not with followOwn={false}',
        followOwn: false,
        own: true,
        following: false,
        unread: 1,
      },
      {
        name: 'does not when it is not own',
        followOwn: true,
        own: false,
        following: false,
        unread: 1,
      },
    ])('$name', async ({ followOwn, own, following, unread }) => {
      const onFollowingChange = vi.fn()
      const { message, state } = await render({
        options: { defaultFollowing: false, followOwn, onFollowingChange },
      })
      expect(state.following).toBe(false)
      message('a', { own })
      await microtasks()
      expect(state.following).toBe(following)
      expect(state.unread).toBe(unread)
      expect(onFollowingChange).toHaveBeenCalledTimes(following ? 1 : 0)
    })

    it('stays where it is for an older one', async () => {
      const { message, messages, state } = await render({ options: { defaultFollowing: false } })
      message('a', { own: true, before: messages[0].element })
      await microtasks()
      expect(state.following).toBe(false)
    })
  })

  describe('branches', () => {
    const conversation: MessageGiven[] = [
      { author: 'Ada' },
      { messageId: 'turn', branches: { defaultBranch: 0, branchCount: 3 } },
      { messageId: 'x', author: 'Ada' },
      { messageId: 'y' },
    ]

    it('is a named group of two named buttons, and nothing for one branch', async () => {
      const { messages, message } = await render({ messages: conversation })
      const { group, previous, next, branches } = messages[1]
      expect(group!.getAttribute('role')).toBe('group')
      expect(group!.getAttribute('aria-label')).toBe('Responses')
      expect(previous.getAttribute('aria-label')).toBe('Previous response')
      expect(next.getAttribute('aria-label')).toBe('Next response')
      expect(thread.messageThreadBranchCount(branches!.state, branches!.options)).toBe('1 / 3')
      const single = message('one', { branches: { branchCount: 1 } })
      expect(single.group!.isConnected).toBe(false)
    })

    it('steps, stops at the ends and keeps the focus there', async () => {
      const onBranchChange = vi.fn()
      const { messages } = await render({
        messages: [{}, { branches: { branchCount: 2, onBranchChange } }],
      })
      const { previous, next } = messages[1]
      expect(previous.getAttribute('aria-disabled')).toBe('true')
      expect(previous.hasAttribute('data-disabled')).toBe(true)
      previous.click()
      expect(onBranchChange).not.toHaveBeenCalled()
      next.focus()
      next.click()
      expect(onBranchChange).toHaveBeenCalledTimes(1)
      expect(onBranchChange.mock.calls[0][0]).toBe(1)
      expect(onBranchChange.mock.calls[0][1].reason).toBe('next-press')
      expect(onBranchChange.mock.calls[0][1].trigger).toBe(next)
      expect(next.getAttribute('aria-disabled')).toBe('true')
      expect(next.hasAttribute('disabled')).toBe(false)
      expect(document.activeElement).toBe(next)
      next.click()
      expect(onBranchChange).toHaveBeenCalledTimes(1)
      previous.click()
      expect(onBranchChange.mock.calls[1][1].reason).toBe('previous-press')
    })

    it.each([
      { name: 'following', defaultFollowing: true },
      { name: 'released', defaultFollowing: false },
    ])('counts and says none of the replies a switch brings, $name', async (row) => {
      const rendered = await render({
        messages: conversation,
        options: { defaultFollowing: row.defaultFollowing },
      })
      const { messages, message, said, state } = rendered
      messages[1].next.click()
      messages[2].remove()
      messages[3].remove()
      message('p', { author: 'Ada' })
      message('q', {})
      await microtasks()
      expect(said()).toEqual(['Response 2 of 3'])
      expect(state.unread).toBe(0)
      vi.advanceTimersByTime(7000)
      await announced()
      expect(said()).toEqual([])
      message('new')
      await announced()
      expect(said()).toEqual(['Grace: Text new'])
      expect(state.unread).toBe(row.defaultFollowing ? 0 : 1)
    })

    it('takes the replies of a renderer that commits them later as the switch too', async () => {
      const { messages, message, said, state } = await render({
        messages: conversation,
        options: { defaultFollowing: false },
      })
      messages[1].next.click()
      await microtasks()
      vi.advanceTimersByTime(3000)
      messages[2].remove()
      messages[3].remove()
      message('p', { author: 'Ada' })
      await announced(7000)
      expect(state.unread).toBe(0)
      expect(said()).toEqual([])
    })

    describe('whose replies are loaded after the ones before went', () => {
      const empty = async () => {
        const rendered = await render({
          messages: conversation,
          options: { defaultFollowing: false },
        })
        const { messages } = rendered
        messages[1].next.click()
        messages[2].remove()
        messages[3].remove()
        await microtasks()
        vi.advanceTimersByTime(7000)
        expect(rendered.said()).toEqual([])
        return rendered
      }

      it.each([
        { name: 'one', loaded: [{}] },
        { name: 'several, an own one last', loaded: [{}, { own: true }] },
      ])('counts, says and follows none of them: $name', async ({ loaded }) => {
        const { message, said, state } = await empty()
        loaded.forEach((given, index) => message(`loaded-${index}`, given))
        await announced()
        expect(said()).toEqual([])
        expect(state.unread).toBe(0)
        expect(state.following).toBe(false)
        message('new')
        await announced()
        expect(said()).toEqual(['Grace: Text new'])
        expect(state.unread).toBe(1)
      })

      it('also when another branch is asked for in between', async () => {
        const { messages, message, said, state } = await empty()
        messages[1].next.click()
        await microtasks()
        vi.advanceTimersByTime(7000)
        message('loaded')
        await announced()
        expect(said()).toEqual([])
        expect(state.unread).toBe(0)
      })

      it('follows an own message sent into it', async () => {
        const { message, state } = await empty()
        message('own', { own: true })
        await microtasks()
        expect(state.following).toBe(true)
      })
    })

    it('says the reply that is written for a branch that was added', async () => {
      const branches = { branch: 0, branchCount: 1 }
      const { messages, message, said } = await render({
        messages: [conversation[0], { branches }, ...conversation.slice(2)],
      })
      messages[1].updateBranches({ branch: 1, branchCount: 2 })
      messages[2].remove()
      messages[3].remove()
      await microtasks()
      vi.advanceTimersByTime(7000)
      message('reply', { pending: true })
      await announced()
      expect(said()).toEqual(['Grace is replying'])
    })

    it('says a message that comes after a switch of the last one', async () => {
      const { messages, message, said } = await render({
        messages: conversation.slice(0, 2),
      })
      messages[1].next.click()
      await microtasks()
      vi.advanceTimersByTime(7000)
      message('new')
      await announced()
      expect(said()).toEqual(['Grace: Text new'])
    })

    it('forgets the unread messages and the batch a switch takes away', async () => {
      const { messages, message, said, state } = await render({
        messages: conversation.slice(0, 3),
        options: { defaultFollowing: false, announce: 'count' },
      })
      const late = message('late')
      await microtasks()
      expect(state.unread).toBe(1)
      messages[1].next.click()
      late.remove()
      message('p')
      await microtasks()
      expect(state.unread).toBe(0)
      expect(said()).toEqual(['Response 2 of 3'])
      vi.advanceTimersByTime(1000)
      expect(said()).toEqual(['Response 2 of 3'])
    })

    it('says a switch of the app, also the one that brings the group in', async () => {
      const { message, said } = await render()
      const reply = message('a', { branches: { branch: 0, branchCount: 1 } })
      await announced()
      vi.advanceTimersByTime(7000)
      expect(said()).toEqual([])
      reply.updateBranches({ branch: 1, branchCount: 2 })
      expect(reply.group!.isConnected).toBe(true)
      expect(said()).toEqual(['Response 2 of 2'])
      reply.updateBranches({ branch: 2, branchCount: 3 })
      expect(said()).toEqual(['Response 3 of 3'])
    })

    it('says nothing of the branches a message comes with', async () => {
      const { message, said } = await render()
      message('a', { announce: false, branches: { defaultBranch: 1, branchCount: 2 } })
      await announced()
      expect(said()).toEqual([])
    })
  })

  describe('keys and focus', () => {
    const three: MessageGiven[] = [{}, {}, {}]
    const stops = (messages: { element: Element }[]) =>
      messages.map((each) => each.element.getAttribute('tabindex')).join(' ')

    it('has one tab stop, the newest message until the reader moves', async () => {
      const { messages, message } = await render({ messages: three })
      expect(stops(messages)).toBe('-1 -1 0')
      const fourth = message('3')
      await microtasks()
      expect(stops([...messages, fourth])).toBe('-1 -1 -1 0')
      messages[1].actions.focus()
      expect(stops([...messages, fourth])).toBe('-1 0 -1 -1')
      const fifth = message('4')
      await microtasks()
      expect(stops([...messages, fourth, fifth])).toBe('-1 0 -1 -1 -1')
    })

    it('moves between the messages from a message itself', async () => {
      const { messages } = await render({ messages: three })
      messages[2].element.focus()
      expect(press(messages[2].element, 'ArrowUp')).toBe(false)
      expect(document.activeElement).toBe(messages[1].element)
      press(messages[1].element, 'Home')
      expect(document.activeElement).toBe(messages[0].element)
      expect(press(messages[0].element, 'ArrowUp')).toBe(true)
      press(messages[0].element, 'End')
      expect(document.activeElement).toBe(messages[2].element)
      expect(press(messages[2].element, 'PageUp')).toBe(true)
      expect(press(messages[2].element, 'ArrowUp', { ctrlKey: true })).toBe(true)
      expect(document.activeElement).toBe(messages[2].element)
    })

    it('moves in the order the messages were given later', async () => {
      const { messages, message } = await render({ messages: three })
      const [a, b, c] = messages.map((each) => each.element)
      b.before(c)
      const last = message('3').element
      await microtasks()
      a.focus()
      const order = [c, b, last]
      for (const next of order) {
        press(document.activeElement!, 'ArrowDown')
        expect(document.activeElement).toBe(next)
      }
    })

    it('leaves the keys of a control inside a message to it', async () => {
      const { messages } = await render({ messages: three })
      const field = document.createElement('textarea')
      messages[1].body.append(field)
      field.focus()
      expect(press(field, 'ArrowUp')).toBe(true)
      expect(press(field, 'Home')).toBe(true)
      expect(document.activeElement).toBe(field)
      messages[1].element.focus()
      expect(press(messages[1].element, 'ArrowUp')).toBe(false)
    })

    it.each([
      { name: 'the next message', gone: [1], to: 2 },
      { name: 'the one before when none follows', gone: [2], to: 1 },
    ])('gives the focus of a removed message to $name', async ({ gone, to }) => {
      const { messages } = await render({ messages: three })
      messages[gone[0]].actions.focus()
      messages[gone[0]].remove()
      expect(document.activeElement).toBe(document.body)
      await microtasks()
      expect(document.activeElement).toBe(messages[to].element)
    })

    it('gives a message its focus back that a renderer moved as others came', async () => {
      const { messages, message, content } = await render({ messages: three })
      messages[1].actions.focus()
      message('new')
      content.insertBefore(messages[1].element, messages[0].element)
      expect(document.activeElement).toBe(document.body)
      await microtasks()
      expect(document.activeElement).toBe(messages[1].element)
    })

    it('leaves the focus alone that had left the message before', async () => {
      const { messages } = await render({ messages: three })
      messages[1].actions.focus()
      messages[1].actions.blur()
      await microtasks()
      messages[1].remove()
      await microtasks()
      expect(document.activeElement).toBe(document.body)
    })

    it('moves no focus for messages that come', async () => {
      const { messages, message } = await render({ messages: three })
      messages[1].element.focus()
      message('a')
      message('b', { before: messages[0].element })
      await microtasks()
      expect(document.activeElement).toBe(messages[1].element)
    })
  })

  describe('actions', () => {
    it('gives its actions and takes them back', async () => {
      const actionsRef = { current: null as Record<string, unknown> | null }
      const rendered = await render({ options: { actionsRef } })
      expect(Object.keys(actionsRef.current!).sort()).toEqual([
        'scrollToEnd',
        'scrollToMessage',
        'scrollToUnread',
      ])
      rendered.unmount()
      expect(actionsRef.current).toBe(null)
    })

    it('moves the focus to a message only when asked', async () => {
      const { api, messages, state } = await render()
      api.scrollToMessage('gone', { focus: true })
      expect(state.following).toBe(true)
      api.scrollToMessage('0')
      expect(state.following).toBe(false)
      expect(document.activeElement).toBe(document.body)
      api.scrollToMessage('0', { focus: true })
      expect(document.activeElement).toBe(messages[0].element)
    })
  })

  describe('dates', () => {
    it('writes the date until the page is hydrated, then "Today"', async () => {
      const { instance } = await render()
      const text = () => thread.messageThreadDate(instance.state, instance.options, { date: DATE })
      expect(text()).toEqual({ dateTime: '2026-01-05', text: 'Monday, January 5, 2026' })
      instance.hydrated()
      expect(text().text).toBe('Today')
    })

    it('counts the days again when a message comes on another one', async () => {
      const { instance, message } = await render()
      instance.hydrated()
      vi.setSystemTime(DATE + 24 * 3_600_000)
      message('a')
      await microtasks()
      expect(thread.messageThreadDate(instance.state, instance.options, { date: DATE }).text).toBe(
        'Yesterday',
      )
    })

    it.each([
      { name: 'when the day ends', pass: () => vi.advanceTimersByTime(24 * 3_600_000) },
      {
        name: 'when the reader comes back to the page',
        pass: () => {
          vi.setSystemTime(DATE + 24 * 3_600_000)
          document.dispatchEvent(new Event('visibilitychange'))
        },
      },
    ])('counts the days again $name', async ({ pass }) => {
      const { instance } = await render()
      const text = () => thread.messageThreadDate(instance.state, instance.options, { date: DATE })
      instance.hydrated()
      expect(text().text).toBe('Today')
      pass()
      expect(text().text).toBe('Yesterday')
    })
  })

  describe('warnings', () => {
    it('names a duplicate id, a message without a name and one without a Body', async () => {
      const { message } = await render()
      message('0')
      message('a', { author: null, time: false })
      message('b', { text: null })
      await announced(0)
      const text = warn.mock.calls.flat().join('\n')
      expect(text).toContain('two messages have the `messageId` "0"')
      expect(text).toContain('a message has no accessible name')
      expect(text).toContain('a message has no <MessageThread.Body>')
    })

    it('is silent for a complete thread', async () => {
      await render()
      await announced(0)
      expect(warn).not.toHaveBeenCalled()
    })
  })
})
