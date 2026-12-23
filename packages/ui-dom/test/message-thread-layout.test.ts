// @vitest-environment jsdom
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { getMessageThreadRows } from '@hamur/ui-core'
import { loadKernel } from '../../ui-core/test/primitive/kernel'
import { InfiniteScrollController } from '../src/infinite-scroll'
import { getMessageThreadPrehydrationScript } from '../src/message-thread-prehydration'
import { DATE, renderThread } from './message-thread-fixture'
import type { MessageGiven } from './message-thread-fixture'

const isJSDOM = /jsdom/.test(navigator.userAgent)

const frames = async (count = 3) => {
  for (let index = 0; index < count; index += 1) {
    await new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve, 0)))
  }
}
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))
const scrollTo = async (element: HTMLElement, top: number) => {
  element.scrollTop = top
  await frames()
}
const topIn = (element: Element, viewport: Element) =>
  element.getBoundingClientRect().top - viewport.getBoundingClientRect().top

const many = (count: number, given: MessageGiven = {}): MessageGiven[] =>
  Array.from({ length: count }, () => ({ height: 40, ...given }))

describe.skipIf(isJSDOM)('MessageThread layout', () => {
  let k: Awaited<ReturnType<typeof loadKernel>>
  let thread: typeof import('../src/message-thread')
  let virtualizer: typeof import('../src/virtualizer')
  const cleanups: (() => void)[] = []
  beforeAll(async () => {
    k = await loadKernel()
    thread = await import('../src/message-thread')
    virtualizer = await import('../src/virtualizer')
  })
  afterEach(() => {
    for (const cleanup of cleanups.splice(0).reverse()) cleanup()
    document.body.innerHTML = ''
    vi.restoreAllMocks()
  })
  const render = async (given: Parameters<typeof renderThread>[2] = {}) => {
    const rendered = renderThread(k, thread, { messages: many(40), ...given })
    cleanups.push(rendered.unmount)
    await frames()
    return rendered
  }

  describe('where it opens', () => {
    it('is the UnreadMarker, with the end released', async () => {
      const onFollowingChange = vi.fn()
      const { state, unread, viewport, said, jump } = await render({
        unreadId: '20',
        options: { onFollowingChange, announceDelay: 0 },
      })
      expect(topIn(unread!, viewport)).toBeCloseTo(0, 0)
      expect(viewport.scrollTop).toBeGreaterThan(500)
      expect(state.following).toBe(false)
      expect(state.unread).toBe(0)
      expect(jump.isConnected).toBe(true)
      expect(said()).toEqual([])
      expect(onFollowingChange).toHaveBeenCalledTimes(1)
      expect(onFollowingChange.mock.calls[0][1].reason).toBe('initial')
    })

    it.each([
      { name: 'without a marker', unreadId: undefined, options: {} },
      { name: 'with the marker in view there', unreadId: '38', options: {} },
      { name: 'with initialPosition="end"', unreadId: '20', options: { initialPosition: 'end' } },
    ])('is the end $name', async ({ unreadId, options }) => {
      const { state, distance, viewport } = await render({ unreadId, options })
      expect(viewport.scrollTop).toBeGreaterThan(1000)
      expect(distance()).toBeLessThan(1)
      expect(state.following).toBe(true)
    })

    it.each([
      { name: 'the marker', unreadId: '20', atMarker: true },
      { name: 'the end without one', unreadId: undefined, atMarker: false },
    ])('is $name with defaultFollowing={false}', async ({ unreadId, atMarker }) => {
      const rendered = await render({ unreadId, options: { defaultFollowing: false } })
      expect(rendered.state.following).toBe(false)
      if (atMarker) expect(topIn(rendered.unread!, rendered.viewport)).toBeCloseTo(0, 0)
      else expect(rendered.distance()).toBeLessThan(1)
    })

    it.each([
      { name: 'the marker once a controlled `following` answers', answers: true },
      { name: 'the end while it does not', answers: false },
    ])('is $name', async ({ answers }) => {
      let ask: boolean | undefined
      const options = {
        following: true,
        onFollowingChange: (next: boolean) => {
          ask = next
        },
      }
      const rendered = renderThread(k, thread, { messages: many(40), unreadId: '20', options })
      cleanups.push(rendered.unmount)
      expect(ask).toBe(false)
      if (answers) rendered.instance.update({ ...options, following: false } as never)
      await frames()
      if (answers) expect(topIn(rendered.unread!, rendered.viewport)).toBeCloseTo(0, 0)
      else expect(rendered.distance()).toBeLessThan(1)
    })

    it('is the marker of a conversation that is filled in later, which is not new', async () => {
      const { message, marker, viewport, state, said } = await render({
        messages: [],
        options: { announceDelay: 0 },
      })
      const messages = many(40).map((given, index) => message(`${index}`, given))
      const unread = marker(messages[20].element)
      await frames(6)
      expect(topIn(unread, viewport)).toBeCloseTo(0, 0)
      expect(state.following).toBe(false)
      expect(state.unread).toBe(0)
      expect(said()).toEqual([])
    })

    it('is not the marker again after the reader followed the end', async () => {
      const { api, message, distance, state } = await render({ unreadId: '20' })
      api.scrollToEnd()
      message('new', { height: 40 })
      await frames()
      expect(state.following).toBe(true)
      expect(distance()).toBeLessThan(1)
    })

    it.each([
      { name: 'the marker', unreadId: '20', position: 'unread' as const },
      { name: 'the end', unreadId: undefined, position: 'unread' as const },
      { name: 'the end by choice', unreadId: '20', position: 'end' as const },
    ])('is the same place before hydration: $name', async ({ unreadId, position }) => {
      let before = -1
      const { viewport } = await render({
        unreadId,
        options: { initialPosition: position },
        style: 'scroll-padding-top:10px',
        wrap(element) {
          const parts = element.querySelectorAll('div')
          for (const part of parts) {
            if (part.textContent === 'New messages') {
              part.setAttribute('data-slot', 'message-thread-unread-marker')
            }
          }
          element.setAttribute('data-following', '')
          const script = document.createElement('script')
          script.textContent = getMessageThreadPrehydrationScript(position)
          element.after(script)
          before = element.scrollTop
          script.remove()
        },
      })
      expect(before).toBeGreaterThan(500)
      expect(viewport.scrollTop).toBeCloseTo(before, 0)
    })
  })

  describe('scrolling to a message', () => {
    it('puts it at the start, under a sticky heading its scroll margin leaves room for', async () => {
      const { api, messages, viewport, state } = await render()
      messages[10].element.style.scrollMarginTop = '30px'
      api.scrollToMessage('10')
      await frames()
      expect(topIn(messages[10].element, viewport)).toBeCloseTo(30, 0)
      expect(state.following).toBe(false)
      api.scrollToMessage('12')
      await frames()
      expect(topIn(messages[12].element, viewport)).toBeCloseTo(0, 0)
    })

    it('goes back to the marker', async () => {
      const { api, unread, viewport } = await render({ unreadId: '20' })
      await scrollTo(viewport, 0)
      api.scrollToUnread()
      await frames()
      expect(topIn(unread!, viewport)).toBeCloseTo(0, 0)
    })
  })

  it.each([
    { followOwn: true, moves: true },
    { followOwn: false, moves: false },
  ])('an own message while released, followOwn $followOwn', async ({ followOwn, moves }) => {
    const { viewport, message, distance } = await render({ options: { followOwn } })
    await scrollTo(viewport, 300)
    message('own', { own: true, height: 40 })
    await frames()
    if (moves) expect(distance()).toBeLessThan(1)
    else expect(viewport.scrollTop).toBe(300)
  })

  describe('a branch switch', () => {
    const conversation = (tail: number): MessageGiven[] => [
      ...many(20),
      { messageId: 'turn', branches: { branchCount: 3 } },
      ...many(tail).map((each, index) => ({ ...each, messageId: `tail-${index}` })),
    ]
    const open = async (tail: number) => {
      const rendered = await render({ messages: conversation(tail) })
      const turn = rendered.messages[20]
      turn.body.style.height = '60px'
      await frames()
      return { ...rendered, turn }
    }

    it.each([
      { name: 'longer', height: 160 },
      { name: 'shorter', height: 20 },
    ])('at the end keeps the button in place for a $name reply', async ({ height }) => {
      const { turn, viewport, state, said, message, distance } = await open(0)
      turn.next.focus()
      const before = topIn(turn.next, viewport)
      turn.next.click()
      turn.body.style.height = `${height}px`
      await frames()
      expect(topIn(turn.next, viewport)).toBeCloseTo(before, 0)
      expect(document.activeElement).toBe(turn.next)
      expect(said()).toEqual(['Response 2 of 3'])
      await wait(550)
      expect(topIn(turn.next, viewport)).toBeCloseTo(before, 0)
      expect(state.following).toBe(true)
      message('new', { height: 40 })
      await frames()
      expect(distance()).toBeLessThan(1)
    })

    it.each([
      { name: 'longer', height: 160 },
      { name: 'shorter', height: 20 },
    ])('in the middle keeps the button in place for a $name reply', async ({ height }) => {
      const { turn, viewport, state, messages, message } = await open(20)
      await scrollTo(viewport, viewport.scrollTop - 700)
      viewport.scrollTop += topIn(turn.next, viewport) - 100
      await frames()
      expect(state.following).toBe(false)
      const before = topIn(turn.next, viewport)
      expect(before).toBeCloseTo(100, 0)
      turn.next.click()
      turn.body.style.height = `${height}px`
      for (const each of messages.slice(21)) each.remove()
      for (let index = 0; index < 10; index += 1) message(`other-${index}`, { height: 40 })
      await frames()
      expect(topIn(turn.next, viewport)).toBeCloseTo(before, 0)
      await wait(550)
      expect(topIn(turn.next, viewport)).toBeCloseTo(before, 0)
      expect(state.unread).toBe(0)
      expect(state.following).toBe(false)
    })

    it('leaves a scroll of the reader after the press alone', async () => {
      const { turn, viewport } = await open(20)
      viewport.scrollTop += topIn(turn.next, viewport) - 100
      await frames()
      turn.next.click()
      await scrollTo(viewport, viewport.scrollTop - 50)
      const { scrollTop } = viewport
      await frames()
      expect(viewport.scrollTop).toBe(scrollTop)
      expect(topIn(turn.next, viewport)).toBeCloseTo(150, 0)
    })
  })

  it('moves by keys and leaves the Page keys to the browser', async () => {
    const { userEvent } = await import('vitest/browser')
    const { messages, viewport, state } = await render()
    messages[39].element.focus()
    await userEvent.keyboard('{Home}')
    await frames()
    expect(document.activeElement).toBe(messages[0].element)
    expect(topIn(messages[0].element, viewport)).toBeGreaterThanOrEqual(0)
    expect(state.following).toBe(false)
    const { scrollTop } = viewport
    await userEvent.keyboard('{PageDown}')
    await vi.waitFor(() => expect(viewport.scrollTop).toBeGreaterThan(scrollTop + 50))
    expect(document.activeElement).toBe(messages[0].element)
  })

  describe('older messages through InfiniteScroll, with no Feed', () => {
    it('loads at the start and keeps the reader in place once', async () => {
      const rendered = await render()
      const { viewport, content, messages, message, said, state } = rendered
      const sentinel = document.createElement('div')
      sentinel.style.height = '1px'
      content.prepend(sentinel)
      let hasMore = true
      const side = { hasMore: false, loading: undefined, error: undefined }
      const load = vi.fn((_: unknown) => {
        const first = messages[0].element
        for (let index = 0; index < 10; index += 1) {
          message(`older-${index}`, { height: 40, before: first })
        }
        hasMore = false
        controller.afterRender()
      })
      const controller: InfiniteScrollController = new InfiniteScrollController(() => ({
        onLoadMore: load,
        sides: { start: { ...side, hasMore }, end: side },
        mode: 'auto',
        threshold: 0,
        maxAutoLoads: 10,
        itemCount: 40,
        totalCount: undefined,
        orientation: 'vertical',
        disabled: false,
        labels: undefined,
      }))
      cleanups.push(() => controller.dispose())
      controller.mount(rendered.root)
      controller.registerSentinel('start', sentinel)
      controller.afterRender()
      await frames()
      expect(load).not.toHaveBeenCalled()
      messages[1].element.focus({ preventScroll: true })
      viewport.scrollTop = 0
      const seen = topIn(messages[1].element, viewport)
      await frames(6)
      expect(load).toHaveBeenCalledTimes(1)
      expect(topIn(messages[1].element, viewport)).toBeCloseTo(seen, 0)
      expect(viewport.scrollTop).toBeCloseTo(400, 0)
      expect(document.activeElement).toBe(messages[1].element)
      expect(state.unread).toBe(0)
      await wait(1050)
      expect(said()).toEqual([])
      expect(controller.isEmpty()).toBe(false)
    })
  })

  describe('with a Virtualizer', () => {
    interface Sent {
      id: string
      author: string
      own?: boolean
    }
    const sent = (id: string, given: Partial<Sent> = {}): Sent => ({
      id,
      author: 'Grace',
      ...given,
    })
    const renderVirtual = async (given: { unreadId?: string; options?: object } = {}) => {
      const rendered = await render({
        messages: [],
        options: { announceDelay: 0, ...given.options },
      })
      const { content, viewport, message, marker } = rendered
      const root = document.createElement('div')
      const inner = document.createElement('div')
      inner.style.position = 'relative'
      root.append(inner)
      content.append(root)
      let list = Array.from({ length: 300 }, (_, index) => sent(`${index}`))
      const rowsOf = () =>
        getMessageThreadRows(list, {
          getId: (each) => each.id,
          getAuthor: (each) => each.author,
          getDate: () => DATE,
          timeZone: 'UTC',
          unreadId: given.unreadId,
        })
      let model = new Map(rowsOf().map((row) => [row.key, row]))
      const params = {
        collection: Array.from(model.keys()),
        groupSizes: null,
        layout: 'list',
        orientation: 'vertical',
        columns: 1,
        estimatedItemSize: 40,
        estimatedColumnWidth: 120,
        activeItem: null,
        keepMounted: [],
        setSize: 300,
        itemAria: 'none',
        anchor: 'end',
        scrollElement: viewport,
        direction: 'ltr',
        initialItemCount: 15,
        enabled: true,
        endReachedThreshold: 0,
        startReachedThreshold: 0,
      }
      const controller = new virtualizer.VirtualizerController(() => params as never)
      const drops = new Map<string, () => void>()
      const drawRow = (key: string) => {
        const row = model.get(key)!
        if (row.type === 'message') {
          const { id, author, own } = row.message
          const each = message(id, { author, own, height: 40 })
          return { element: each.element as HTMLElement, remove: each.remove }
        }
        const element = row.type === 'unread' ? marker(null) : document.createElement('h3')
        element.style.height = '20px'
        return { element, remove: () => element.remove() }
      }
      const draw = () => {
        const snapshot = controller.getRenderSnapshot()
        inner.style.height = `${snapshot.spacerSize}px`
        const seen = new Set<string>()
        for (const row of snapshot.sections.flatMap((section) => section.rows)) {
          seen.add(row.key)
          if (!drops.has(row.key)) {
            const each = drawRow(row.key)
            each.element.style.position = 'absolute'
            each.element.style.margin = '0'
            inner.append(each.element)
            controller.measureRef(row.key)(each.element)
            drops.set(row.key, () => {
              controller.measureRef(row.key)(null)
              each.remove()
            })
          }
          const element = controller.handle.getRowElement(row.key) as HTMLElement
          element.style.top = `${controller.getItemMetrics(row.index)!.offset}px`
        }
        for (const [key, drop] of Array.from(drops)) {
          if (seen.has(key)) continue
          drops.delete(key)
          drop()
        }
      }
      const stop = controller.subscribe(draw)
      cleanups.push(() => {
        stop()
        controller.dispose()
      })
      draw()
      controller.mount(root)
      controller.sync()
      await frames(8)
      const setList = async (next: Sent[]) => {
        list = next
        model = new Map(rowsOf().map((row) => [row.key, row]))
        params.collection = Array.from(model.keys())
        controller.sync()
        await frames(8)
      }
      const find = (id: string) => content.querySelector<HTMLElement>(`#m-${id}`)
      return { ...rendered, setList, find, add: (...more: Sent[]) => setList([...list, ...more]) }
    }

    it('opens at the end, and at the marker with the end released', async () => {
      const atEnd = await renderVirtual()
      expect(atEnd.distance()).toBeLessThan(1)
      expect(atEnd.state.following).toBe(true)
      atEnd.unmount()
      const { content, viewport, state } = await renderVirtual({ unreadId: '150' })
      const marker = Array.from(content.querySelectorAll('div')).find(
        (each) => each.textContent === 'New messages',
      )!
      expect(topIn(marker, viewport)).toBeCloseTo(0, 0)
      expect(state.following).toBe(false)
      expect(state.unread).toBe(0)
    })

    it('scrolls to a message that is not mounted, and focuses it when asked', async () => {
      const { api, find, viewport, state } = await renderVirtual()
      expect(find('40')).toBe(null)
      api.scrollToMessage('40', { focus: true })
      await frames(10)
      expect(topIn(find('40')!, viewport)).toBeCloseTo(0, 0)
      expect(document.activeElement).toBe(find('40'))
      expect(state.following).toBe(false)
    })

    it('goes to the first and the last message by keys', async () => {
      const { find, state } = await renderVirtual()
      const press = (key: string) =>
        document.activeElement!.dispatchEvent(
          new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }),
        )
      find('299')!.focus()
      press('Home')
      await frames(10)
      expect(document.activeElement).toBe(find('0'))
      expect(state.following).toBe(false)
      press('End')
      await frames(10)
      expect(document.activeElement).toBe(find('299'))
    })

    it('says new messages, and follows an own one that is mounted', async () => {
      const { add, said, viewport, distance, state } = await renderVirtual()
      await add(sent('new'))
      expect(said()).toEqual(['Grace: Text new'])
      await scrollTo(viewport, viewport.scrollTop - 60)
      expect(state.following).toBe(false)
      await add(sent('own', { author: 'Ada', own: true }))
      expect(state.following).toBe(true)
      expect(distance()).toBeLessThan(1)
    })

    it('does not follow an own message a scroll mounts', async () => {
      const { add, viewport, state, setList } = await renderVirtual()
      await setList([sent('a')])
      await setList([
        ...Array.from({ length: 200 }, (_, index) => sent(`b${index}`, { own: true })),
        sent('a'),
      ])
      await add(sent('c'))
      await scrollTo(viewport, 2000)
      await scrollTo(viewport, 2400)
      expect(state.following).toBe(false)
    })

    it('counts and says none of the replies a switch brings', async () => {
      const { api, find, setList, state, said, viewport } = await renderVirtual()
      await scrollTo(viewport, viewport.scrollTop - 60)
      expect(state.following).toBe(false)
      const head = Array.from({ length: 298 }, (_, index) => sent(`${index}`))
      api.branchSwitched(find('297')!, 1, 2)
      await setList([...head, sent('p'), sent('q'), sent('r')])
      expect(state.unread).toBe(0)
      expect(said()).toEqual(['Response 2 of 2'])
      await setList([...head, sent('p'), sent('q'), sent('r'), sent('s')])
      expect(state.unread).toBe(1)
    })
  })
})
