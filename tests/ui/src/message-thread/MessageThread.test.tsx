import * as React from 'react'
import { beforeAll, describe, expect, it, vi } from 'vitest'
import { createRenderer, isJSDOM } from '#test-utils'
import { act, screen } from '@mui/internal-test-utils'
import { runScripts } from '../overflow-list/fixtures'
import { realWait, settle as flush, tick, useWarningClock } from '../neutral/timing'
import {
  DATE,
  DAY,
  MessageThread,
  Paged,
  Thread,
  Turns,
  Windowed,
  distance,
  following,
  item,
  jump,
  message,
  part,
  ported,
  queryItem,
  queryJump,
  root,
  rowsOf,
  said,
  scrollTo,
  seq,
  settle,
  status,
  topIn,
  viewport,
} from './fixtures'

/**
 * The behavior tests of MessageThread. Upstream has no message thread, so this file is the spec: it
 * is written once in the neutral form and runs on every adapter and on the React mirror. Following,
 * holding the place and the scroll pauses are Log's and are tested there.
 *
 * jsdom has no layout, so there a thread is released through `following`; everything that reads a
 * scroll position runs in a browser.
 */

const released = { defaultFollowing: false }
const ada = message('a', { author: 'Ada' })
const two = [ada, message('b')]
const three = [ada, message('b'), message('c')]

describe.skipIf(!ported)('<MessageThread />', () => {
  const { render, renderToString } = createRenderer()

  const announced = async (milliseconds = 1000) => {
    await flush()
    await tick(milliseconds)
  }

  const press = async (element: HTMLElement) => {
    await act(async () => element.click())
    await flush()
  }

  const focus = async (element: HTMLElement) => {
    await act(async () => element.focus())
  }

  describe('markup', () => {
    it('renders a named log of articles, a heading for the day and a hidden Status', async () => {
      await render(<Thread messages={two} unreadId="b" rootProps={released} />)

      expect(screen.getByRole('log', { name: 'Conversation' })).toBe(viewport())
      expect(viewport()).toHaveAttribute('tabindex', '0')
      expect(viewport()).toHaveAttribute('aria-live', 'off')
      expect(screen.getAllByRole('article')).toEqual([item('a'), item('b')])
      expect(part('author', 'a').tagName).toBe('SPAN')
      expect(part('time', 'a').tagName).toBe('TIME')
      expect(part('body', 'a').tagName).toBe('DIV')
      expect(screen.getByRole('heading', { level: 3 })).toHaveTextContent('Monday, January 5, 2026')
      expect(screen.getByTestId('unread')).toHaveTextContent('New messages')
      expect(status()).toHaveAttribute('aria-live', 'polite')
      expect(jump().tagName).toBe('BUTTON')
    })

    it('names each message by its author and time, also a continuation', async () => {
      await render(<Thread messages={[message('a'), message('b')]} />)

      for (const id of ['a', 'b']) {
        expect(item(id)).toHaveAccessibleName(`Grace ${part('time', id).textContent}`)
        expect(part('time', id).textContent).toMatch(/^9:30\s+AM$/)
      }
      expect(part('time', 'a')).toHaveAttribute('datetime', '2026-01-05T09:30:00.000Z')
      expect(part('author', 'a').style.position).toBe('')
      expect(part('author', 'b').style.position).toBe('absolute')
      expect(item('a')).toHaveAttribute('data-group-start')
      expect(item('a')).not.toHaveAttribute('data-group-end')
      expect(item('b')).not.toHaveAttribute('data-group-start')
      expect(item('b')).toHaveAttribute('data-group-end')
    })

    it('marks own and pending messages', async () => {
      const { setProps } = await render(
        <Thread messages={[message('a', { own: true, pending: true })]} />,
      )
      expect(item('a')).toHaveAttribute('data-own')
      expect(item('a')).toHaveAttribute('data-pending')
      expect(item('a')).toHaveAttribute('aria-busy', 'true')

      await setProps({ messages: [message('a')] })

      expect(item('a')).not.toHaveAttribute('data-own')
      expect(item('a')).not.toHaveAttribute('data-pending')
      expect(item('a')).not.toHaveAttribute('aria-busy')
    })

    it('says "Today" and "Yesterday", and formats the date when a format is given', async () => {
      await render(
        <MessageThread.Root locale="en-US" timeZone="UTC">
          <MessageThread.DateSeparator data-testid="today" date={Date.now()} />
          <MessageThread.DateSeparator data-testid="yesterday" date={Date.now() - DAY} />
          <MessageThread.DateSeparator
            data-testid="formatted"
            date={Date.now()}
            format={{ year: 'numeric' }}
          />
        </MessageThread.Root>,
      )
      await flush()

      expect(screen.getByTestId('today')).toHaveTextContent('Today')
      expect(screen.getByTestId('yesterday')).toHaveTextContent('Yesterday')
      expect(screen.getByTestId('formatted')).toHaveTextContent(String(new Date().getUTCFullYear()))
      expect(screen.getByTestId('formatted')).not.toHaveTextContent('Today')
    })

    it('updates Today when switching time zones after local midnight', async () => {
      const morning = Date.UTC(2026, 0, 5, 7)
      const now = vi.spyOn(Date, 'now').mockReturnValue(morning)
      try {
        const { setProps } = await render(
          <MessageThread.Root locale="en-US" timeZone="UTC">
            <MessageThread.DateSeparator data-testid="day" date={morning} />
          </MessageThread.Root>,
        )
        await flush()
        expect(screen.getByTestId('day')).toHaveTextContent('Today')
        now.mockReturnValue(morning + 2 * 60 * 60 * 1000)
        await setProps({ timeZone: 'America/Los_Angeles' })
        await flush()
        expect(screen.getByTestId('day')).toHaveTextContent('Yesterday')
      } finally {
        now.mockRestore()
      }
    })

    it('uses the labels given', async () => {
      await render(
        <Thread
          messages={[message('a', { branches: { branchCount: 2 } })]}
          unreadId="a"
          rootProps={{
            ...released,
            labels: {
              unreadMarker: 'Neu',
              branches: 'Antworten',
              previousBranch: 'Vorige',
              nextBranch: 'Naechste',
              jumpToEnd: 'Ans Ende',
            },
          }}
        />,
      )

      expect(screen.getByTestId('unread')).toHaveTextContent('Neu')
      expect(screen.getByRole('group', { name: 'Antworten' })).toBe(part('branches', 'a'))
      expect(screen.getByRole('button', { name: 'Vorige' })).toBe(part('previous', 'a'))
      expect(screen.getByRole('button', { name: 'Naechste' })).toBe(part('next', 'a'))
      expect(jump()).toHaveTextContent('Ans Ende')
    })
  })

  describe('getMessageThreadRows', () => {
    it('gives one date row per day, the unread row and the groups', () => {
      const rows = rowsOf(
        [message(1), message(2), message(3), message(4, { date: DATE + DAY })],
        '3',
      )

      expect(rows.map((row: any) => row.key)).toEqual([
        'date-2026-01-05',
        'message-1',
        'message-2',
        'unread',
        'message-3',
        'date-2026-01-06',
        'message-4',
      ])
      expect(
        rows
          .filter((row: any) => row.type === 'message')
          .map((row: any) => [row.groupStart, row.groupEnd]),
      ).toEqual([
        [true, false],
        [false, true],
        [true, true],
        [true, true],
      ])
    })
  })

  describe('announcements', () => {
    useWarningClock()

    it('says the author and the body of a new message, and nothing else of it', async () => {
      const { setProps } = await render(<Thread messages={two} />)
      const text = (
        <React.Fragment>
          Done.<span data-log-ignore="">Thinking</span>
        </React.Fragment>
      )

      await setProps({
        messages: [...two, message('c', { text: text as any, branches: { branchCount: 2 } })],
      })
      await announced()

      expect(said()).toEqual(['Grace: Done.'])
    })

    it("is silent for the first render, older messages and the reader's own", async () => {
      const { setProps } = await render(<Thread messages={two} />)
      await announced()
      expect(said()).toEqual([])

      await setProps({ messages: [message('old'), ...two, message('own', { own: true })] })
      await announced()

      expect(said()).toEqual([])
    })

    it('is silent for a conversation loaded into an empty thread, not for what comes after', async () => {
      const { setProps } = await render(<Thread messages={[]} />)

      await setProps({ messages: [...three, message('own', { own: true })] })
      await announced()
      expect(said()).toEqual([])
      await setProps({ messages: [...three, message('own', { own: true }), message('new')] })
      await announced()

      expect(said()).toEqual(['Grace: Text new'])
    })

    it('says a reply that starts an empty thread with the message it answers', async () => {
      const { setProps } = await render(<Thread messages={[]} />)

      await setProps({ messages: [message('own', { own: true }), message('b', { pending: true })] })
      await announced()

      expect(said()).toEqual(['Grace is replying'])
    })

    it('says an own message that asks for it', async () => {
      const { setProps } = await render(<Thread messages={two} />)

      await setProps({ messages: [...two, message('own', { own: true, announce: true })] })
      await announced()

      expect(said()).toEqual(['Grace: Text own'])
    })

    it('says the number above announceLimit', async () => {
      const { setProps } = await render(<Thread messages={two} rootProps={{ announceLimit: 1 }} />)

      await setProps({ messages: [...two, ...seq(1, 2)] })
      await announced()

      expect(said()).toEqual(['2 new messages'])
    })

    it.each([
      { announce: 'off', expected: [] as string[] },
      { announce: 'count', expected: ['1 new message'] },
    ])('says $expected with announce="$announce"', async ({ announce, expected }) => {
      const { setProps } = await render(<Thread messages={two} rootProps={{ announce }} />)

      await setProps({ messages: [...two, message('c')] })
      await announced()

      expect(said()).toEqual(expected)
    })

    it('says once that an author is replying, and the reply once when it is done', async () => {
      const { setProps } = await render(<Thread messages={two} />)
      const reply = (text: string, pending: boolean) => [...two, message('c', { text, pending })]

      await setProps({ messages: reply('Do', true) })
      await announced(999)
      expect(said()).toEqual([])
      await tick(1)
      expect(said()).toEqual(['Grace is replying'])
      await tick(8000)
      await setProps({ messages: reply('Don', true) })
      await announced(5000)
      expect(said()).toEqual([])

      await setProps({ messages: reply('Done', false) })
      await announced()
      expect(said()).toEqual(['Grace: Done'])
      await tick(8000)
      await announced(5000)
      expect(said()).toEqual([])
    })

    it('says no wait with an empty replying label', async () => {
      const { setProps } = await render(
        <Thread messages={two} rootProps={{ labels: { replying: '' } }} />,
      )

      await setProps({ messages: [...two, message('c', { pending: true })] })
      await announced()

      expect(said()).toEqual([])
    })
  })

  describe('prop: followOwn', () => {
    it.each([
      { name: 'follows again for an own message', followOwn: true, own: true, follows: true },
      {
        name: 'stays for an own message with followOwn={false}',
        followOwn: false,
        own: true,
        follows: false,
      },
      { name: "stays for another author's message", followOwn: true, own: false, follows: false },
    ])('$name', async ({ followOwn, own, follows }) => {
      const { setProps } = await render(
        <Thread messages={two} rootProps={{ ...released, followOwn }} />,
      )
      expect(following()).toBe(false)

      await setProps({ messages: [...two, message('c', { own })] })
      await flush()

      expect(following()).toBe(follows)
      if (follows) {
        expect(queryJump()?.hidden ?? true).toBe(true)
      } else {
        expect(jump()).toHaveAttribute('data-count', '1')
      }
    })
  })

  describe('<MessageThread.Branches />', () => {
    useWarningClock()

    it('is a named group with the place shown, and nothing for one branch', async () => {
      await render(
        <Thread
          messages={[
            message('a', { branches: { branchCount: 1 } }),
            message('b', { branches: { defaultBranch: 1, branchCount: 3 } }),
          ]}
        />,
      )

      expect(screen.queryByTestId('branches-a')).toBe(null)
      expect(screen.getByRole('group', { name: 'Responses' })).toBe(part('branches', 'b'))
      expect(screen.getByRole('button', { name: 'Previous response' })).toBe(part('previous', 'b'))
      expect(screen.getByRole('button', { name: 'Next response' })).toBe(part('next', 'b'))
      expect(part('count', 'b')).toHaveTextContent('2 / 3')
    })

    it('steps, stops at the ends and keeps the focus on the button', async () => {
      const onBranchChange = vi.fn()
      await render(<Turns onBranchChange={onBranchChange} />)
      const previous = () => part('previous', 'turn')
      const next = () => part('next', 'turn')
      expect(previous()).toHaveAttribute('aria-disabled', 'true')
      expect(previous()).toHaveAttribute('data-disabled')
      expect(previous()).not.toHaveAttribute('disabled')
      await press(previous())
      expect(onBranchChange).not.toHaveBeenCalled()

      await focus(next())
      await press(next())
      await press(next())

      expect(part('count', 'turn')).toHaveTextContent('3 / 3')
      expect(next()).toHaveAttribute('aria-disabled', 'true')
      expect(next()).toHaveFocus()
      await press(next())
      await press(previous())
      expect(onBranchChange.mock.calls.map((call) => [call[0], call[1].reason])).toEqual([
        [1, 'next-press'],
        [2, 'next-press'],
        [1, 'previous-press'],
      ])
    })

    it.each([
      { name: 'at the end while following', replies: false, rootProps: {} },
      { name: 'at the end while released', replies: false, rootProps: released },
      { name: 'mid-thread while following', replies: true, rootProps: {} },
      { name: 'mid-thread while released', replies: true, rootProps: released },
    ])('says only the branch shown, $name', async ({ replies, rootProps }) => {
      await render(<Turns replies={replies} rootProps={rootProps} />)

      await press(part('next', 'turn'))

      expect(said()).toEqual(['Response 2 of 3'])
      await tick(8000)
      await announced()
      expect(said()).toEqual([])
      expect(queryJump()?.getAttribute('data-count') ?? null).toBe(null)
      if (replies) {
        expect(queryItem('reply-1')).not.toBe(null)
        expect(queryItem('reply-0')).toBe(null)
      }
    })

    it('counts, says and follows none of the replies that are loaded after a switch', async () => {
      const turn = (branch: number) => message('turn', { branches: { branch, branchCount: 2 } })
      const { setProps } = await render(
        <Thread messages={[turn(0), message('a'), message('b')]} rootProps={released} />,
      )
      await setProps({ messages: [turn(1)] })
      await announced()
      expect(said()).toEqual(['Response 2 of 2'])
      await tick(8000)

      const loaded = [turn(1), message('c'), message('d', { own: true })]
      await setProps({ messages: loaded })
      await announced()
      expect(said()).toEqual([])
      expect(jump()).not.toHaveAttribute('data-count')

      await setProps({ messages: [...loaded, message('new')] })
      await announced()
      expect(said()).toEqual(['Grace: Text new'])
      expect(jump()).toHaveAttribute('data-count', '1')
    })

    it('says a message that comes after a switch of the last one', async () => {
      const branches = { branch: 0, branchCount: 2 }
      const turn = message('turn', { branches })
      const { setProps } = await render(<Thread messages={[turn]} />)
      await setProps({ messages: [message('turn', { branches: { ...branches, branch: 1 } })] })
      await announced()
      expect(said()).toEqual(['Response 2 of 2'])
      await tick(8000)

      await setProps({
        messages: [message('turn', { branches: { ...branches, branch: 1 } }), message('new')],
      })
      await announced()

      expect(said()).toEqual(['Grace: Text new'])
    })
  })

  describe('keys and focus', () => {
    const stops = () => screen.getAllByRole('article').map((each) => each.getAttribute('tabindex'))

    it('has one tab stop, the newest message until the reader moves', async () => {
      const { setProps } = await render(<Thread messages={three} />)
      expect(stops()).toEqual(['-1', '-1', '0'])

      await setProps({ messages: [...three, message('d')] })
      await flush()
      expect(stops()).toEqual(['-1', '-1', '-1', '0'])

      await focus(part('copy', 'b'))
      await setProps({ messages: [...three, message('d'), message('e')] })
      await flush()

      expect(stops()).toEqual(['-1', '0', '-1', '-1', '-1'])
    })

    it('moves between the messages with the arrows, Home and End', async () => {
      const { user } = await render(<Thread messages={three} />)
      await focus(item('c'))

      await user.keyboard('{ArrowUp}')
      expect(item('b')).toHaveFocus()
      await user.keyboard('{Home}')
      expect(item('a')).toHaveFocus()
      await user.keyboard('{ArrowUp}')
      expect(item('a')).toHaveFocus()
      await user.keyboard('{ArrowDown}')
      expect(item('b')).toHaveFocus()
      await user.keyboard('{End}')
      expect(item('c')).toHaveFocus()
    })

    it('moves in the order the messages were given later', async () => {
      const { user, setProps } = await render(<Thread messages={three} />)
      await setProps({ messages: [ada, message('c'), message('b')] })
      await flush()
      await focus(item('a'))

      await user.keyboard('{ArrowDown}')
      expect(item('c')).toHaveFocus()
      await user.keyboard('{End}')

      expect(item('b')).toHaveFocus()
    })

    it.each(['{ArrowUp}', '{ArrowDown}', '{Home}', '{End}'])(
      'leaves %s to a field inside a message',
      async (key) => {
        const { user } = await render(<Thread messages={three} />)
        await focus(part('note', 'b'))

        await user.keyboard(key)

        expect(part('note', 'b')).toHaveFocus()
      },
    )

    it.each([
      { name: 'the next message', gone: 'b', to: 'c' },
      { name: 'the one before when none follows', gone: 'c', to: 'b' },
    ])('gives the focus of a removed message to $name', async ({ gone, to }) => {
      const { setProps } = await render(<Thread messages={three} />)
      await focus(item(gone))

      await setProps({ messages: three.filter((each) => each.id !== gone) })
      await flush()

      expect(item(to)).toHaveFocus()
    })

    it('moves no focus for messages that come', async () => {
      const { setProps } = await render(<Thread messages={three} />)
      await focus(item('b'))

      await setProps({ messages: [message('old'), ...three, message('d')] })
      await flush()

      expect(item('b')).toHaveFocus()
    })
  })

  describe('prop: actionsRef', () => {
    it('releases the end for a message and focuses it only when asked', async () => {
      const actionsRef = { current: null as any }
      await render(<Thread messages={three} rootProps={{ actionsRef }} />)

      await act(async () => actionsRef.current.scrollToMessage('gone', { focus: true }))
      expect(following()).toBe(true)

      await act(async () => actionsRef.current.scrollToMessage('a'))
      await flush()
      expect(following()).toBe(false)
      expect(item('a')).not.toHaveFocus()

      await act(async () => actionsRef.current.scrollToMessage('a', { focus: true }))
      expect(item('a')).toHaveFocus()

      await act(async () => actionsRef.current.scrollToEnd())
      await flush()
      expect(following()).toBe(true)
    })
  })

  describe('server rendering', () => {
    beforeAll(() => {
      if (isJSDOM) {
        Element.prototype.scrollTo ??= () => {}
      }
    })

    it('renders the messages, names, dates and an empty Status, with no JumpToEnd', async () => {
      const { container } = await renderToString(<Thread messages={two} unreadId="b" />)
      const find = (id: string) => container.querySelector(`[data-testid="${id}"]`) as HTMLElement

      expect(find('viewport')).toHaveAttribute('role', 'log')
      expect(find('message-b')).toHaveAttribute('aria-labelledby')
      expect(find('date-2026-01-05')).toHaveTextContent('Monday, January 5, 2026')
      expect(find('unread')).toHaveTextContent('New messages')
      expect(find('status').children).toHaveLength(0)
      expect(find('jump')).toBe(null)
      expect(container.querySelector('script')).toBe(null)
    })

    it('hydrates without a warning or an error, and says nothing', async () => {
      const { hydrate } = await renderToString(
        <Thread
          messages={seq(1, 30)}
          unreadId="10"
          viewportProps={{ renderBeforeHydration: true }}
        />,
      )

      await expect(async () => {
        await expect(async () => {
          await act(async () => {
            await hydrate()
          })
        }).not.toErrorDev()
      }).not.toWarnDev()
      await flush()

      expect(said()).toEqual([])
    })

    it.skipIf(isJSDOM).each([
      { name: 'at the marker', unreadId: '10' },
      { name: 'at the end', unreadId: undefined },
    ])('opens $name before hydration and stays there', async ({ unreadId }) => {
      const { container, hydrate } = await renderToString(
        <Thread
          messages={seq(1, 30)}
          unreadId={unreadId}
          height={40}
          viewportProps={{ renderBeforeHydration: true }}
        />,
      )
      const scroller = container.querySelector('[data-testid="viewport"]') as HTMLElement
      expect(scroller.scrollTop).toBe(0)

      runScripts(container)
      const before = scroller.scrollTop
      expect(before).toBeGreaterThan(0)

      await act(async () => {
        await hydrate()
      })
      await settle()

      expect(Math.abs(viewport().scrollTop - before)).toBeLessThan(1)
    })
  })

  describe.skipIf(isJSDOM)('where it opens', () => {
    const open = async (props: React.ComponentProps<typeof Thread>) => {
      await render(<Thread messages={seq(1, 30)} height={40} {...props} />)
      await settle()
    }

    it('is the UnreadMarker, with the end released', async () => {
      const onFollowingChange = vi.fn()
      await open({ unreadId: '10', rootProps: { onFollowingChange } })

      expect(Math.abs(topIn(screen.getByTestId('unread')))).toBeLessThan(1)
      expect(following()).toBe(false)
      expect(jump()).not.toHaveAttribute('data-count')
      expect(onFollowingChange.mock.calls.map((call) => [call[0], call[1].reason])).toEqual([
        [false, 'initial'],
      ])
    })

    it.each([
      { name: 'without a marker', unreadId: undefined, rootProps: {} },
      { name: 'with initialPosition="end"', unreadId: '10', rootProps: { initialPosition: 'end' } },
      { name: 'with all after the marker in view there', unreadId: '29', rootProps: {} },
    ])('is the end $name', async ({ unreadId, rootProps }) => {
      await open({ unreadId, rootProps })

      expect(distance()).toBeLessThan(1)
      expect(following()).toBe(true)
    })

    it('leaves a scroll margin above a message it scrolls to', async () => {
      const actionsRef = { current: null as any }
      await open({
        rootProps: { actionsRef },
        messageProps: {
          style: { display: 'block', height: '40px', scrollMarginTop: '30px' },
        },
      })

      await act(async () => actionsRef.current.scrollToMessage('10', { focus: true }))
      await settle()

      expect(Math.abs(topIn(item(10)) - 30)).toBeLessThan(1)
      expect(item(10)).toHaveFocus()
    })
  })

  describe.skipIf(isJSDOM)('a branch switch', () => {
    it.each([
      { name: 'longer', heights: [60, 160, 60] },
      { name: 'shorter', heights: [100, 30, 60] },
    ])('keeps the pressed button in place for a $name reply', async ({ heights }) => {
      await render(<Turns turnHeights={heights} />)
      await settle()
      const next = () => part('next', 'turn')
      await focus(next())
      const before = topIn(next())

      await press(next())
      await settle()
      await realWait(600)

      expect(Math.abs(topIn(next()) - before)).toBeLessThan(1)
      expect(next()).toHaveFocus()
    })
  })

  describe.skipIf(isJSDOM)('older messages through InfiniteScroll, with no Feed', () => {
    it('loads at the start, holds the place and keeps the focus', async () => {
      const onLoad = vi.fn()
      await render(<Paged onLoad={onLoad} />)
      await settle()
      await focus(item(12))
      await settle()

      await scrollTo(0)
      const before = topIn(item(12))
      await realWait(300)
      await settle()

      expect(onLoad).toHaveBeenCalledTimes(1)
      expect(item(1)).toBeInTheDocument()
      expect(Math.abs(topIn(item(12)) - before)).toBeLessThan(1)
      expect(item(12)).toHaveFocus()
      await realWait(1100)
      expect(said()).toEqual([])
    })
  })

  describe.skipIf(isJSDOM)('with a Virtualizer', () => {
    const many = seq(1, 300)
    const open = async (props: Partial<React.ComponentProps<typeof Windowed>> = {}) => {
      const result = await render(<Windowed messages={many} {...props} />)
      await settle()
      await settle()
      return result
    }

    it('finds a virtual message whose id is also a later row key', async () => {
      const actionsRef = { current: null as any }
      await open({ messages: [message('message-20'), ...many], rootProps: { actionsRef } })
      await act(async () => actionsRef.current.scrollToMessage('message-20', { focus: true }))
      await settle()
      await settle()
      expect(item('message-20')).toHaveFocus()
    })

    it('jumps to a message that is not mounted and focuses it', async () => {
      const actionsRef = { current: null as any }
      await open({ rootProps: { actionsRef } })
      expect(queryItem(20)).toBe(null)

      await act(async () => actionsRef.current.scrollToMessage('20', { focus: true }))
      await settle()
      await settle()

      expect(item(20)).toHaveFocus()
      expect(following()).toBe(false)
    })

    it('moves to the first and the last message by keys', async () => {
      const { user } = await open()
      await focus(item(300))

      await user.keyboard('{Home}')
      await settle()
      await settle()
      expect(item(1)).toHaveFocus()

      await user.keyboard('{End}')
      await settle()
      await settle()
      expect(item(300)).toHaveFocus()
    })

    it('moves by one message from a row that scrolled out of the window', async () => {
      const actionsRef = { current: null as any }
      const { user } = await open({ rootProps: { actionsRef } })
      await act(async () => actionsRef.current.scrollToMessage('150', { focus: true }))
      await settle()
      await settle()
      await scrollTo(0)
      await settle()
      expect(queryItem(152)).toBe(null)

      await user.keyboard('{ArrowDown}')
      await settle()
      await settle()

      expect(item(151)).toHaveFocus()
      expect(topIn(item(151))).toBeGreaterThan(-1)
      expect(topIn(item(151))).toBeLessThan(200)
    })

    it('says a message added far below the reader once, and follows an own one', async () => {
      const { setProps } = await open()
      await scrollTo(400)
      expect(following()).toBe(false)

      const later = [...many, message('new', { date: DATE + DAY })]
      await setProps({ messages: later })
      await settle()
      expect(jump()).toHaveAttribute('data-count', '1')
      await realWait(1100)
      expect(said()).toEqual(['Grace: Text new'])

      await setProps({ messages: [...later, message('own', { own: true, date: DATE + DAY })] })
      await settle()
      await settle()
      expect(following()).toBe(true)
      expect(distance()).toBeLessThan(1)
      await realWait(1100)
      expect(said()).toEqual(['Grace: Text new'])
    })

    it('opens at the marker with the end released', async () => {
      await open({ unreadId: '150' })

      expect(Math.abs(topIn(screen.getByTestId('unread').parentElement!))).toBeLessThan(1)
      expect(following()).toBe(false)
    })
  })

  describe('development warnings', () => {
    useWarningClock()

    const warned = async () => {
      await flush()
      await tick(1000)
    }

    it('warns about nothing for a complete thread', async () => {
      await expect(async () => {
        await render(<Thread />)
        await warned()
      }).not.toWarnDev()
    })

    it('warns for two messages with one messageId', async () => {
      await expect(async () => {
        await render(
          <MessageThread.Root>
            <MessageThread.Viewport aria-label="Conversation">
              <MessageThread.Content>
                {[0, 1].map((each) => (
                  <MessageThread.Message key={each} messageId="same">
                    <MessageThread.Author>Grace</MessageThread.Author>
                    <MessageThread.Body>Hi</MessageThread.Body>
                  </MessageThread.Message>
                ))}
              </MessageThread.Content>
            </MessageThread.Viewport>
            <MessageThread.Status />
          </MessageThread.Root>,
        )
        await warned()
      }).toWarnDev('two messages have the `messageId` "same"')
    })
  })

  describe('prop: following', () => {
    it('marks the Root and the Viewport while following and not while released', async () => {
      const { setProps } = await render(<Thread rootProps={{ following: true }} />)
      expect(root()).toHaveAttribute('data-following')
      expect(viewport()).toHaveAttribute('data-following')

      await setProps({ rootProps: { following: false } })

      expect(root()).not.toHaveAttribute('data-following')
      expect(viewport()).not.toHaveAttribute('data-following')
    })
  })
})
