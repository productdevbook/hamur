import * as React from 'react'
import { beforeAll, describe, expect, it, vi } from 'vitest'
import { createRenderer, isJSDOM } from '#test-utils'
import { act, screen } from '@mui/internal-test-utils'
import { runScripts } from '../overflow-list/fixtures'
import { realWait, settle as flush, tick, useWarningClock } from '../neutral/timing'
import {
  Grouped,
  Log,
  Output,
  Windowed,
  content,
  distance,
  following,
  jump,
  line,
  noJump,
  pointer,
  ported,
  queryJump,
  root,
  said,
  scrollTo,
  seq,
  settle,
  status,
  viewport,
} from './fixtures'

/**
 * The behavior tests of Log. Upstream has no log, so this file is the spec: it is written once in
 * the neutral form and runs on every adapter and on the React mirror.
 *
 * jsdom has no layout, so there a Log is released through `following`; everything that reads a
 * scroll position runs in a browser.
 */

const released = { defaultFollowing: false }

describe.skipIf(!ported)('<Log />', () => {
  const { render, renderToString } = createRenderer()

  describe('markup', () => {
    it('renders divs and a button', async () => {
      await render(<Output rootProps={released} />)

      for (const element of [root(), viewport(), content(), line(1), status()]) {
        expect(element.tagName).toBe('DIV')
      }
      expect(jump().tagName).toBe('BUTTON')
      expect(jump()).toHaveAttribute('type', 'button')
    })

    it('makes the Viewport a named log with a tab stop', async () => {
      await render(<Output />)

      expect(screen.getByRole('log', { name: 'Build output' })).toBe(viewport())
      expect(viewport()).toHaveAttribute('tabindex', '0')
    })

    it('renders an empty polite Status without a role, last in the Root and visually hidden', async () => {
      await render(<Output />)

      expect(status()).toHaveAttribute('aria-live', 'polite')
      expect(status()).not.toHaveAttribute('role')
      expect(status()).not.toHaveAttribute('aria-atomic')
      expect(status().children).toHaveLength(0)
      expect(root().lastElementChild).toBe(status())
      expect(['absolute', 'fixed']).toContain(status().style.position)
      expect(status().style.width).toBe('1px')
    })

    it.each([
      { announce: 'text', live: 'off' },
      { announce: 'count', live: 'off' },
      { announce: 'off', live: 'off' },
      { announce: 'native', live: null },
    ])('has aria-live $live on the Viewport for announce="$announce"', async (row) => {
      await render(<Output rootProps={{ announce: row.announce }} />)

      expect(viewport().getAttribute('aria-live')).toBe(row.live)
    })

    it('marks the Root and the Viewport while following and not while released', async () => {
      const { setProps } = await render(<Output rootProps={{ following: true }} />)
      expect(root()).toHaveAttribute('data-following')
      expect(viewport()).toHaveAttribute('data-following')
      expect(root()).not.toHaveAttribute('data-unread')

      await setProps({ rootProps: { following: false } })

      expect(root()).not.toHaveAttribute('data-following')
      expect(viewport()).not.toHaveAttribute('data-following')
    })

    it('marks a pending Item busy until it is done', async () => {
      const lines = [{ id: 1, text: 'Writing', pending: true }, ...seq(2, 1)]
      const { setProps } = await render(<Output lines={lines} />)
      expect(line(1)).toHaveAttribute('aria-busy', 'true')
      expect(line(1)).toHaveAttribute('data-pending')
      expect(line(2)).not.toHaveAttribute('aria-busy')
      expect(line(2)).not.toHaveAttribute('data-pending')

      await setProps({ lines: [{ id: 1, text: 'Written' }, ...seq(2, 1)] })

      expect(line(1)).not.toHaveAttribute('aria-busy')
      expect(line(1)).not.toHaveAttribute('data-pending')
    })

    it('renders Content and Items as the elements render gives', async () => {
      await render(<Output contentProps={{ render: <ol /> }} itemProps={{ render: <li /> }} />)

      expect(content().tagName).toBe('OL')
      expect(line(1).tagName).toBe('LI')
      expect(screen.getAllByRole('listitem')).toHaveLength(3)
    })

    it('hands each part its state', async () => {
      await render(
        <Output
          rootProps={{ ...released, className: (s: any) => `r-${s.following}-${s.unread}` }}
          viewportProps={{ className: (s: any) => `v-${s.following}-${typeof s.atStart}` }}
          itemProps={{ className: (s: any) => `i-${s.pending}` }}
          jumpProps={{ className: (s: any) => `j-${s.following}-${s.unread}` }}
        />,
      )

      expect(root()).toHaveClass('r-false-0')
      expect(viewport()).toHaveClass('v-false-boolean')
      expect(line(1)).toHaveClass('i-false')
      expect(jump()).toHaveClass('j-false-0')
    })
  })

  describe('<Log.JumpToEnd />', () => {
    it('is absent while following and says where it goes while released', async () => {
      const { setProps } = await render(<Output rootProps={{ following: true }} />)
      expect(queryJump()).toBe(null)

      await setProps({ rootProps: { following: false } })

      expect(screen.getByRole('button', { name: 'Jump to latest' })).toBe(jump())
      expect(jump()).not.toHaveAttribute('data-count')
      expect(jump()).not.toHaveAttribute('inert')
    })

    it('stays mounted and inert while following with keepMounted', async () => {
      const { setProps } = await render(
        <Output rootProps={{ following: true }} jumpProps={{ keepMounted: true }} />,
      )
      expect(jump()).toHaveAttribute('inert')

      await setProps({ rootProps: { following: false } })

      expect(jump()).not.toHaveAttribute('inert')
    })

    it('shows the children given in place of its label', async () => {
      await render(<Output rootProps={released} jumpProps={{ children: 'Down' }} />)

      expect(jump()).toHaveTextContent('Down')
      expect(jump()).not.toHaveTextContent('Jump to latest')
    })

    it('follows on a press, reports trigger-press and moves focus to the Viewport', async () => {
      const onFollowingChange = vi.fn()
      const { user } = await render(<Output rootProps={{ ...released, onFollowingChange }} />)
      expect(following()).toBe(false)

      await user.click(jump())
      await flush()

      expect(following()).toBe(true)
      expect(noJump()).toBe(true)
      expect(onFollowingChange.mock.calls.map((call) => [call[0], call[1].reason])).toEqual([
        [true, 'trigger-press'],
      ])
      expect(viewport()).toHaveFocus()
    })

    it.each(['{Enter}', ' '])('works from the keyboard with %j', async (key) => {
      const { user } = await render(<Output rootProps={released} />)
      await act(() => jump().focus())

      await user.keyboard(key)
      await flush()

      expect(following()).toBe(true)
      expect(viewport()).toHaveFocus()
    })

    it('is a button with a tab stop when rendered as a div with nativeButton={false}', async () => {
      const { user } = await render(
        <Output rootProps={released} jumpProps={{ nativeButton: false, render: <div /> }} />,
      )
      expect(screen.getByRole('button', { name: 'Jump to latest' })).toBe(jump())
      expect(jump()).toHaveAttribute('tabindex', '0')
      await act(() => jump().focus())

      await user.keyboard('{Enter}')
      await flush()

      expect(following()).toBe(true)
    })

    it('stays released when the change is canceled', async () => {
      const { user } = await render(
        <Output
          rootProps={{ ...released, onFollowingChange: (_: boolean, d: any) => d.cancel() }}
        />,
      )

      await user.click(jump())
      await flush()

      expect(following()).toBe(false)
      expect(jump()).toBeVisible()
    })

    it('waits for a controlled following, and moves focus when it answers', async () => {
      const onFollowingChange = vi.fn()
      const { user, setProps } = await render(
        <Output rootProps={{ following: false, onFollowingChange }} />,
      )

      await user.click(jump())
      await flush()

      expect(onFollowingChange).toHaveBeenCalledTimes(1)
      expect(following()).toBe(false)

      await setProps({ rootProps: { following: true, onFollowingChange } })
      await flush()

      expect(noJump()).toBe(true)
      expect(viewport()).toHaveFocus()
    })
  })

  describe('prop: following', () => {
    it('reports no change the app makes', async () => {
      const onFollowingChange = vi.fn()
      const { setProps } = await render(
        <Output rootProps={{ following: true, onFollowingChange }} />,
      )

      await setProps({ rootProps: { following: false, onFollowingChange } })
      await setProps({ rootProps: { following: true, onFollowingChange } })

      expect(onFollowingChange).not.toHaveBeenCalled()
    })
  })

  describe('prop: actionsRef', () => {
    it('follows again from scrollToEnd() and reports imperative-action', async () => {
      const actionsRef: { current: any } = { current: null }
      const onFollowingChange = vi.fn()
      await render(<Output rootProps={{ ...released, actionsRef, onFollowingChange }} />)

      await act(async () => actionsRef.current.scrollToEnd())
      await flush()

      expect(following()).toBe(true)
      expect(onFollowingChange.mock.calls.map((call) => [call[0], call[1].reason])).toEqual([
        [true, 'imperative-action'],
      ])
    })

    it.skipIf(isJSDOM)('stays where it is when the change is canceled', async () => {
      const actionsRef: { current: any } = { current: null }
      const onFollowingChange = (next: boolean, details: any) => {
        if (next) details.cancel()
      }
      await render(
        <Output lines={seq(1, 50)} rootProps={{ ...released, actionsRef, onFollowingChange }} />,
      )
      await scrollTo(100)

      await act(async () => actionsRef.current.scrollToEnd())
      await settle()

      expect(following()).toBe(false)
      expect(viewport().scrollTop).toBe(100)
    })

    it('reports nothing while already following', async () => {
      const actionsRef: { current: any } = { current: null }
      const onFollowingChange = vi.fn()
      await render(<Output rootProps={{ actionsRef, onFollowingChange }} />)

      await act(async () => actionsRef.current.scrollToEnd())
      await flush()

      expect(onFollowingChange).not.toHaveBeenCalled()
    })
  })

  describe('unread', () => {
    const rootProps = { following: false }

    it('counts the Items added after the end while released', async () => {
      const { setProps } = await render(<Output lines={seq(10, 3)} rootProps={rootProps} />)

      await setProps({ lines: seq(10, 5) })
      await flush()

      expect(jump()).toHaveAttribute('data-count', '2')
      expect(jump()).toHaveTextContent('2 new')
      expect(root()).toHaveAttribute('data-unread')

      await setProps({ lines: seq(10, 6) })
      await flush()

      expect(jump()).toHaveAttribute('data-count', '3')
      expect(screen.getByRole('button', { name: '3 new' })).toBe(jump())
    })

    it('counts pending and unannounced Items too', async () => {
      const { setProps } = await render(<Output lines={seq(1, 2)} rootProps={rootProps} />)

      await setProps({
        lines: [
          ...seq(1, 2),
          { id: 3, text: 'a', pending: true },
          { id: 4, text: 'b', announce: false },
        ],
      })
      await flush()

      expect(jump()).toHaveAttribute('data-count', '2')
    })

    it.each([
      { name: 'older Items added before the first', next: [...seq(5, 5), ...seq(10, 3)] },
      { name: 'the oldest trimmed', next: seq(11, 2) },
    ])('does not count $name', async ({ next }) => {
      const { setProps } = await render(<Output lines={seq(10, 3)} rootProps={rootProps} />)

      await setProps({ lines: next })
      await flush()

      expect(root()).not.toHaveAttribute('data-unread')
      expect(jump()).toHaveTextContent('Jump to latest')
    })

    it('counts only the new Items when the oldest go in the same update', async () => {
      const { setProps } = await render(<Output lines={seq(10, 3)} rootProps={rootProps} />)

      await setProps({ lines: seq(11, 3) })
      await flush()

      expect(jump()).toHaveAttribute('data-count', '1')
    })

    it('takes an Item retracted from the end off the count', async () => {
      const { setProps } = await render(<Output lines={seq(1, 2)} rootProps={rootProps} />)
      await setProps({ lines: seq(1, 4) })
      await flush()
      expect(jump()).toHaveAttribute('data-count', '2')

      await setProps({ lines: seq(1, 3) })
      await flush()

      expect(jump()).toHaveAttribute('data-count', '1')
    })

    it('takes an Item retracted before a newer one off the count', async () => {
      const { setProps } = await render(<Output lines={seq(1, 2)} rootProps={rootProps} />)
      await setProps({ lines: seq(1, 4) })
      await flush()
      expect(jump()).toHaveAttribute('data-count', '2')

      await setProps({ lines: [...seq(1, 2), ...seq(4, 1)] })
      await flush()

      expect(jump()).toHaveAttribute('data-count', '1')
    })

    it('keeps an Item with a new key in the count', async () => {
      const { setProps } = await render(<Output lines={seq(1, 2)} rootProps={rootProps} />)
      const lines = (id: number) => [...seq(1, 2), { id, text: 'Hi' }, ...seq(10, 1)]
      await setProps({ lines: lines(3) })
      await flush()
      expect(jump()).toHaveAttribute('data-count', '2')

      await setProps({ lines: lines(4) })
      await flush()

      expect(jump()).toHaveAttribute('data-count', '2')
    })

    it('counts nothing that arrived while following', async () => {
      const { setProps } = await render(<Output rootProps={{ following: true }} />)
      await setProps({ lines: seq(1, 5) })
      await flush()

      await setProps({ lines: seq(1, 5), rootProps: { following: false } })
      await flush()

      expect(jump()).toHaveTextContent('Jump to latest')
      expect(root()).not.toHaveAttribute('data-unread')
    })

    it('starts over once the log follows again', async () => {
      const { setProps, user } = await render(<Output rootProps={released} />)
      await setProps({ lines: seq(1, 5) })
      await flush()
      expect(jump()).toHaveAttribute('data-count', '2')

      await user.click(jump())
      await flush()
      expect(root()).not.toHaveAttribute('data-unread')
    })

    it.each([
      { name: 'the list is replaced', steps: [seq(100, 3)] },
      { name: 'a cleared log is filled again', steps: [[], seq(100, 2)] },
    ])('follows again with nothing unread when $name', async ({ steps }) => {
      const onFollowingChange = vi.fn()
      const { setProps } = await render(<Output rootProps={{ ...released, onFollowingChange }} />)
      await setProps({ lines: seq(1, 5) })
      await flush()
      expect(jump()).toHaveAttribute('data-count', '2')

      for (const lines of steps) {
        await setProps({ lines })
        await flush()
      }

      expect(following()).toBe(true)
      expect(root()).not.toHaveAttribute('data-unread')
      expect(noJump()).toBe(true)
      expect(onFollowingChange.mock.calls.map((call) => call[1].reason)).toEqual([
        'imperative-action',
      ])
    })
  })

  describe('prop: labels', () => {
    useWarningClock()

    it('says jumpToEnd and unread in its button', async () => {
      const labels = { jumpToEnd: 'Ans Ende', unread: '{count} neu' }
      const { setProps } = await render(<Output rootProps={{ following: false, labels }} />)
      expect(jump()).toHaveTextContent('Ans Ende')

      await setProps({ lines: seq(1, 5) })
      await flush()

      expect(jump()).toHaveTextContent('2 neu')
    })

    it.each([
      { name: 'a string', added: '{count} Zeilen', expected: ['2 Zeilen'] },
      { name: 'a function', added: (count: number) => `${count} rows`, expected: ['2 rows'] },
      { name: 'empty', added: '', expected: [] },
    ])('announces added as $name', async ({ added, expected }) => {
      const { setProps } = await render(
        <Output rootProps={{ announce: 'count', labels: { added } }} />,
      )

      await setProps({ lines: seq(1, 5) })
      await flush()
      await tick(1000)

      expect(said()).toEqual(expected)
    })
  })

  describe('announcements', () => {
    useWarningClock()

    const announced = async (milliseconds = 1000) => {
      await flush()
      await tick(milliseconds)
    }

    it('says nothing of the Items of the first render', async () => {
      await render(<Output />)

      await announced()

      expect(said()).toEqual([])
    })

    it('says the Items of one window together, one element each', async () => {
      const { setProps } = await render(<Output />)

      await setProps({ lines: seq(1, 4) })
      await announced(600)
      await setProps({ lines: seq(1, 5) })
      await announced(399)
      expect(said()).toEqual([])

      await tick(1)

      expect(said()).toEqual(['Line 4', 'Line 5'])
    })

    it('says the first Items of an empty log', async () => {
      const { setProps } = await render(<Output lines={[]} />)

      await setProps({ lines: seq(1, 1) })
      await announced()

      expect(said()).toEqual(['Line 1'])
    })

    it('announces while released too', async () => {
      const { setProps } = await render(<Output rootProps={{ following: false }} />)

      await setProps({ lines: seq(1, 4) })
      await announced()

      expect(said()).toEqual(['Line 4'])
    })

    it('waits for announceDelay', async () => {
      const { setProps } = await render(<Output rootProps={{ announceDelay: 3000 }} />)

      await setProps({ lines: seq(1, 4) })
      await announced(2999)
      expect(said()).toEqual([])

      await tick(1)

      expect(said()).toEqual(['Line 4'])
    })

    it.each([
      { added: 3, limit: undefined, expected: ['Line 4', 'Line 5', 'Line 6'] },
      { added: 4, limit: undefined, expected: ['4 new messages'] },
      { added: 2, limit: 1, expected: ['2 new messages'] },
    ])('says $expected for $added Items', async ({ added, limit, expected }) => {
      const { setProps } = await render(
        <Output rootProps={limit === undefined ? {} : { announceLimit: limit }} />,
      )

      await setProps({ lines: seq(1, 3 + added) })
      await announced()

      expect(said()).toEqual(expected)
    })

    it.each([
      { added: 1, expected: '1 new message' },
      { added: 2, expected: '2 new messages' },
    ])('says only $expected with announce="count"', async ({ added, expected }) => {
      const { setProps } = await render(<Output rootProps={{ announce: 'count' }} />)

      await setProps({ lines: seq(1, 3 + added) })
      await announced()

      expect(said()).toEqual([expected])
    })

    it.each(['off', 'native'])('says nothing with announce="%s"', async (announce) => {
      const { setProps } = await render(<Output rootProps={{ announce }} />)

      await setProps({ lines: seq(1, 4) })
      await announced()

      expect(said()).toEqual([])
    })

    it('leaves out an Item with announce={false}', async () => {
      const { setProps } = await render(<Output />)

      await setProps({
        lines: [...seq(1, 3), { id: 4, text: 'Mine', announce: false }, { id: 5, text: 'Theirs' }],
      })
      await announced()

      expect(said()).toEqual(['Theirs'])
    })

    it('says a pending Item once, when it is done', async () => {
      const { setProps } = await render(<Output />)
      const reply = (text: string, pending: boolean) => [...seq(1, 3), { id: 4, text, pending }]

      await setProps({ lines: reply('Hel', true) })
      await announced()
      await setProps({ lines: reply('Hello wor', true) })
      await announced()
      expect(said()).toEqual([])

      await setProps({ lines: reply('Hello world', false) })
      await announced()
      expect(said()).toEqual(['Hello world'])

      await tick(7000)
      await setProps({ lines: reply('Hello world!', false) })
      await announced()
      expect(said()).toEqual([])
    })

    it.each([
      { name: 'older Items', next: [...seq(5, 5), ...seq(10, 3)] },
      { name: 'a replaced list', next: seq(100, 3) },
      { name: 'trimmed Items', next: seq(11, 2) },
    ])('says nothing of $name', async ({ next }) => {
      const { setProps } = await render(<Output lines={seq(10, 3)} />)

      await setProps({ lines: next })
      await announced()

      expect(said()).toEqual([])
    })

    it('says nothing of what fills a cleared log, and then what is added to it', async () => {
      const { setProps } = await render(<Output />)

      await setProps({ lines: [] })
      await flush()
      await setProps({ lines: seq(100, 2) })
      await announced()
      expect(said()).toEqual([])

      await setProps({ lines: seq(100, 3) })
      await announced()

      expect(said()).toEqual(['Line 102'])
    })

    it('leaves out an Item retracted before its window ends', async () => {
      const { setProps } = await render(<Output />)

      await setProps({ lines: seq(1, 5) })
      await announced(500)
      await setProps({ lines: seq(1, 4) })
      await announced(500)

      expect(said()).toEqual(['Line 4'])
    })

    it('leaves out an Item retracted while a newer one stays', async () => {
      const { setProps } = await render(<Output />)

      await setProps({ lines: seq(1, 5) })
      await announced(500)
      await setProps({ lines: [...seq(1, 3), ...seq(5, 1)] })
      await announced(500)

      expect(said()).toEqual(['Line 5'])
    })

    it.each([
      { name: 'once in its place before its window ends', after: 500, expected: ['Hi', 'Line 10'] },
      { name: 'no second time after it', after: 8000, expected: [] },
    ])('says an Item with a new key $name', async ({ after, expected }) => {
      const { setProps } = await render(<Output lines={seq(1, 2)} />)
      const lines = (id: number) => [...seq(1, 2), { id, text: 'Hi' }, ...seq(10, 1)]
      await setProps({ lines: lines(3) })
      await announced(after)

      await setProps({ lines: lines(4) })
      await announced()

      expect(said()).toEqual(expected)
    })

    it('empties the Status after a while', async () => {
      const { setProps } = await render(<Output />)
      await setProps({ lines: seq(1, 4) })
      await announced()

      await tick(6999)
      expect(said()).toEqual(['Line 4'])

      await tick(1)
      expect(said()).toEqual([])
    })

    it('reads what assistive technology gets of an Item, without data-log-ignore', async () => {
      const text = (
        <React.Fragment>
          <span data-log-ignore="">12:00 </span>
          <span>Tests </span>
          <span aria-hidden="true">* </span>
          <span hidden>secret </span>
          <span style={{ display: 'none' }}>gone </span>
          <img alt="passed" />
          <div>in 3 s</div>
        </React.Fragment>
      )
      const { setProps } = await render(<Output />)

      await setProps({ lines: [...seq(1, 3), { id: 4, text: text as any }] })
      await announced()

      expect(said()).toEqual(['Tests passed in 3 s'])
    })
  })

  describe('development warnings', () => {
    useWarningClock()

    const warned = async () => {
      await flush()
      await tick(1000)
    }

    it('warns about nothing for a named log with Items and a Status', async () => {
      await expect(async () => {
        const { setProps } = await render(<Output />)
        await setProps({ lines: seq(1, 4) })
        await warned()
      }).not.toWarnDev()
    })

    it('warns for a Viewport without a name', async () => {
      await expect(async () => {
        await render(<Output viewportProps={{ 'aria-label': undefined }} />)
        await warned()
      }).toWarnDev('no accessible name')
    })

    it('warns when Items arrive and there is no Status', async () => {
      await expect(async () => {
        const { setProps } = await render(<Output status={false} />)
        await setProps({ lines: seq(1, 4) })
        await warned()
      }).toWarnDev('no <Log.Status>')
    })

    it.skipIf(isJSDOM)('warns for a filled Content with no Item', async () => {
      await expect(async () => {
        await render(
          <Log.Root>
            <Log.Viewport
              aria-label="Build output"
              style={{ display: 'block', height: '100px', overflow: 'auto' }}
            >
              <Log.Content>
                <pre style={{ height: '400px' }}>output</pre>
              </Log.Content>
            </Log.Viewport>
          </Log.Root>,
        )
        await warned()
      }).toWarnDev('has no <Log.Item>')
    })
  })

  describe('server rendering', () => {
    // A jsdom server render can run the prehydration script, and jsdom has no `scrollTo`.
    beforeAll(() => {
      if (isJSDOM) {
        Element.prototype.scrollTo ??= () => {}
      }
    })

    const server = (container: Element, testId: string) =>
      container.querySelector(`[data-testid="${testId}"]`) as HTMLElement

    it('renders the log, its Items and an empty Status, with no JumpToEnd', async () => {
      const { container } = await renderToString(<Output />)

      expect(server(container, 'viewport')).toHaveAttribute('role', 'log')
      expect(server(container, 'viewport')).toHaveAttribute('aria-live', 'off')
      expect(server(container, 'viewport')).toHaveAttribute('tabindex', '0')
      expect(server(container, 'root')).toHaveAttribute('data-following')
      expect(server(container, 'line-3')).toHaveTextContent('Line 3')
      expect(server(container, 'status')).toHaveAttribute('aria-live', 'polite')
      expect(server(container, 'status').children).toHaveLength(0)
      expect(server(container, 'jump')).toBe(null)
      expect(container.querySelector('script')).toBe(null)
    })

    it('renders the prehydration script right after the Viewport', async () => {
      const { container } = await renderToString(
        <Output viewportProps={{ renderBeforeHydration: true }} />,
      )

      const script = server(container, 'viewport').nextElementSibling as HTMLElement
      expect(script.tagName).toBe('SCRIPT')
      expect(script.textContent).not.toBe('')
    })

    it('hydrates without a warning or an error', async () => {
      const { hydrate } = await renderToString(
        <Output lines={seq(1, 30)} viewportProps={{ renderBeforeHydration: true }} />,
      )

      await expect(async () => {
        await expect(async () => {
          await hydrate()
        }).not.toErrorDev()
      }).not.toWarnDev()
      await flush()

      expect(following()).toBe(true)
      expect(said()).toEqual([])
    })

    it.skipIf(isJSDOM)(
      'is at the end before hydration with renderBeforeHydration, and stays there',
      async () => {
        const { container, hydrate } = await renderToString(
          <Output lines={seq(1, 50)} viewportProps={{ renderBeforeHydration: true }} />,
        )
        const scroller = server(container, 'viewport')
        const fromEnd = () => scroller.scrollHeight - scroller.clientHeight - scroller.scrollTop
        expect(scroller.scrollTop).toBe(0)

        runScripts(container)

        expect(scroller.scrollTop).toBeGreaterThan(0)
        expect(fromEnd()).toBeLessThan(1)

        await hydrate()
        await settle()

        expect(distance()).toBeLessThan(1)
        expect(following()).toBe(true)
      },
    )
  })

  describe.skipIf(isJSDOM)('while following', () => {
    it('opens at the end', async () => {
      await render(<Output lines={seq(1, 50)} />)
      await settle()

      expect(viewport().scrollTop).toBeGreaterThan(0)
      expect(distance()).toBeLessThan(1)
    })

    it('follows a new Item and a growing one', async () => {
      const { setProps } = await render(<Output lines={seq(1, 50)} />)
      await settle()

      await setProps({ lines: seq(1, 51) })
      await settle()
      expect(distance()).toBeLessThan(1)

      await act(async () => {
        line(51).style.height = '300px'
      })
      await settle()
      expect(distance()).toBeLessThan(1)
      expect(following()).toBe(true)
    })

    it('writes at once under a smooth scroll-behavior', async () => {
      const { setProps } = await render(
        <Output lines={seq(1, 50)} viewportStyle={{ scrollBehavior: 'smooth' }} />,
      )
      await settle()

      await setProps({ lines: seq(1, 90) })
      await settle()

      expect(distance()).toBeLessThan(1)
    })

    it('keeps the end when the Viewport shrinks', async () => {
      const { setProps } = await render(<Output lines={seq(1, 50)} />)
      await settle()

      await setProps({ viewportHeight: 90 })
      await settle()

      expect(viewport().clientHeight).toBe(90)
      expect(distance()).toBeLessThan(1)
      expect(following()).toBe(true)
    })

    it('is not released by content that shrinks', async () => {
      const onFollowingChange = vi.fn()
      const { setProps } = await render(
        <Output lines={seq(1, 50)} rootProps={{ onFollowingChange }} />,
      )
      await settle()

      await setProps({ lines: seq(1, 20) })
      await settle()
      await setProps({ lines: seq(1, 21) })
      await settle()

      expect(onFollowingChange).not.toHaveBeenCalled()
      expect(distance()).toBeLessThan(1)
    })

    it('keeps the end of a log that drops as many Items as it adds', async () => {
      const { setProps } = await render(<Output lines={seq(1, 50)} />)
      await settle()

      for (let first = 2; first <= 6; first += 1) {
        await setProps({ lines: seq(first, 50) })
        await settle()
      }

      expect(distance()).toBeLessThan(1)
      expect(following()).toBe(true)
    })

    it('follows with fractional sizes and positions', async () => {
      const { setProps } = await render(
        <Output lines={seq(1, 50)} lineHeight={20.3} viewportHeight={199.6} />,
      )
      await settle()

      await setProps({ lines: seq(1, 53) })
      await settle()
      await scrollTo(viewport().scrollTop - 0.5)

      expect(following()).toBe(true)
      expect(distance()).toBeLessThan(2)
    })

    it('never moves focus', async () => {
      const { setProps } = await render(<Output lines={seq(1, 50)} />)
      await settle()
      await act(() => viewport().focus())

      await setProps({ lines: seq(2, 50) })
      await settle()

      expect(viewport()).toHaveFocus()
    })
  })

  describe.skipIf(isJSDOM)('release', () => {
    const open = async (rootProps: Record<string, any> = {}) => {
      const result = await render(<Output lines={seq(1, 50)} rootProps={rootProps} />)
      await settle()
      return result
    }

    it('leaves the position alone once released, and counts what arrives', async () => {
      const onFollowingChange = vi.fn()
      const { setProps } = await open({ onFollowingChange })

      await scrollTo(100)
      expect(following()).toBe(false)
      expect(onFollowingChange.mock.calls.map((call) => [call[0], call[1].reason])).toEqual([
        [false, 'scroll'],
      ])

      await setProps({ lines: seq(1, 52) })
      await settle()

      expect(viewport().scrollTop).toBe(100)
      expect(jump()).toHaveAttribute('data-count', '2')
    })

    it.each([
      { name: 'within the threshold', rootProps: {}, up: 10, follows: true },
      { name: 'past the threshold', rootProps: {}, up: 60, follows: false },
      {
        name: 'within a wider endThreshold',
        rootProps: { endThreshold: 100 },
        up: 60,
        follows: true,
      },
      {
        name: 'past a narrower endThreshold',
        rootProps: { endThreshold: 4 },
        up: 10,
        follows: false,
      },
    ])('follows: $follows after a scroll $name', async ({ rootProps, up, follows }) => {
      await open(rootProps)

      await scrollTo(viewport().scrollTop - up)

      expect(following()).toBe(follows)
    })

    it.each([
      { name: 'scrollIntoView', move: () => line(5).scrollIntoView() },
      {
        name: 'focus on an earlier line',
        move: () => {
          line(5).tabIndex = -1
          line(5).focus()
        },
      },
    ])('is released by $name', async ({ move }) => {
      await open()

      await act(async () => move())
      await settle()

      expect(following()).toBe(false)
    })

    it.each(['{PageUp}', '{Home}', '{ArrowUp}{ArrowUp}{ArrowUp}'])(
      'is released by the key %s on the Viewport',
      async (keys) => {
        const { userEvent } = await import('vitest/browser')
        await open()
        await act(() => viewport().focus())

        await act(() => userEvent.keyboard(keys))
        // The browser's own scroll for a key is smooth.
        await realWait(400)
        await settle()

        expect(following()).toBe(false)
      },
    )

    it('is released by the wheel and follows again when it returns to the end', async () => {
      const { commands } = await import('vitest/browser')
      await open()

      const wheel = async (deltaY: number) => {
        await act(() => (commands as any).wheelOver('[data-testid="viewport"]', deltaY))
        await realWait(400)
        await settle()
      }

      await wheel(-300)
      expect(following()).toBe(false)

      await wheel(2000)
      expect(following()).toBe(true)
      await act(() => (commands as any).parkPointer())
    })

    it('follows again on a scroll back to the end', async () => {
      const { setProps } = await open()
      const end = viewport().scrollTop
      await scrollTo(100)
      expect(following()).toBe(false)

      await scrollTo(end)
      expect(following()).toBe(true)
      expect(noJump()).toBe(true)

      await setProps({ lines: seq(1, 52) })
      await settle()
      expect(distance()).toBeLessThan(1)
    })

    it('goes to the end from JumpToEnd', async () => {
      const { user } = await open()
      await scrollTo(100)

      await user.click(jump())
      await settle()

      expect(distance()).toBeLessThan(1)
      expect(following()).toBe(true)
      expect(viewport()).toHaveFocus()
    })

    it('goes to the end when a controlled following turns on', async () => {
      const { setProps } = await render(
        <Output lines={seq(1, 50)} rootProps={{ following: true }} />,
      )
      await settle()
      await setProps({ rootProps: { following: false } })
      await scrollTo(100)

      await setProps({ rootProps: { following: true } })
      await settle()

      expect(distance()).toBeLessThan(1)
    })

    it('stays where it is under a controlled following={false}', async () => {
      const { setProps } = await render(
        <Output lines={seq(1, 50)} rootProps={{ following: true }} />,
      )
      await settle()
      const { scrollTop } = viewport()

      await setProps({ rootProps: { following: false } })
      await setProps({ lines: seq(1, 55), rootProps: { following: false } })
      await settle()

      expect(viewport().scrollTop).toBe(scrollTop)
    })

    it('marks the start', async () => {
      await open()
      expect(viewport()).not.toHaveAttribute('data-at-start')

      await scrollTo(0)

      expect(viewport()).toHaveAttribute('data-at-start')
    })
  })

  describe.skipIf(isJSDOM)('pauses', () => {
    it('does not scroll while a pointer is down on the lines, and catches up after', async () => {
      const { setProps } = await render(<Output lines={seq(1, 50)} />)
      await settle()
      const { scrollTop } = viewport()

      await pointer('pointerdown', line(48))
      await setProps({ lines: seq(1, 52) })
      await settle()
      expect(viewport().scrollTop).toBe(scrollTop)

      await pointer('pointerup', document.body, { buttons: 0 })
      await settle()
      expect(distance()).toBeLessThan(1)
    })

    it('does not hold for a press on the scrollbar', async () => {
      const { setProps } = await render(
        <Output lines={seq(1, 50)} viewportStyle={{ borderRight: '12px solid' }} />,
      )
      await settle()
      const rect = viewport().getBoundingClientRect()

      await pointer('pointerdown', viewport(), { clientX: rect.right - 4, clientY: rect.top + 20 })
      await setProps({ lines: seq(1, 52) })
      await settle()

      expect(distance()).toBeLessThan(1)
      await pointer('pointerup', document.body, { buttons: 0 })
    })

    it('catches up after a press beside the lines', async () => {
      const { setProps } = await render(<Output lines={seq(1, 50)} />)
      await settle()

      await act(async () => viewport().click())
      await setProps({ lines: seq(1, 52) })
      expect(distance()).toBeGreaterThan(1)
      await realWait(600)
      await settle()

      expect(distance()).toBeLessThan(1)
    })

    it.each([
      { name: 'keeps its trigger in place after a press', press: true },
      { name: 'follows the growth that no press made', press: false },
    ])('a group opened near the end: $name', async ({ press }) => {
      const { setProps } = await render(<Grouped {...(press ? {} : { open: false })} />)
      await settle()
      const trigger = () => screen.getByTestId('trigger')
      const { top } = trigger().getBoundingClientRect()

      if (press) {
        await act(async () => trigger().click())
      } else {
        await setProps({ open: true })
      }
      await settle()
      await realWait(600)
      await settle()

      expect(screen.getByText('Trace')).toBeVisible()
      if (press) {
        expect(trigger().getBoundingClientRect().top).toBeCloseTo(top, 0)
        await setProps({ lines: seq(1, 31) })
        await settle()
        expect(distance()).toBeLessThan(1)
      } else {
        expect(trigger().getBoundingClientRect().top).toBeLessThan(top - 100)
      }
    })
  })

  describe.skipIf(isJSDOM).each([{ anchoring: 'auto' }, { anchoring: 'none' }])(
    'the place while released, overflow-anchor $anchoring',
    ({ anchoring }) => {
      const open = async (top: number) => {
        const result = await render(
          <Output lines={seq(101, 50)} viewportStyle={{ overflowAnchor: anchoring }} />,
        )
        await settle()
        await scrollTo(top)
        return result
      }
      const offset = (id: number) =>
        line(id).getBoundingClientRect().top - viewport().getBoundingClientRect().top

      it.each([
        { name: 'the start', top: 0, seen: 101 },
        { name: 'the middle', top: 410, seen: 121 },
      ])('keeps the lines in view on a prepend at $name', async ({ top, seen }) => {
        const { setProps } = await open(top)
        const before = offset(seen)

        await setProps({ lines: seq(91, 60) })
        await settle()

        expect(Math.abs(offset(seen) - before)).toBeLessThan(1)
        expect(viewport().scrollTop).toBeGreaterThan(top + 150)
      })

      it('keeps them on a prepend whose content reads the layout as it mounts', async () => {
        const { setProps } = await open(410)
        const before = offset(121)
        const read = vi.fn((element: HTMLElement | null) => {
          element?.getBoundingClientRect()
        })
        const older = seq(91, 10).map((each) => ({
          ...each,
          text: (<span ref={read}>{each.text}</span>) as any,
        }))

        await setProps({ lines: [...older, ...seq(101, 50)] })
        await settle()

        expect(read).toHaveBeenCalled()
        expect(Math.abs(offset(121) - before)).toBeLessThan(1)
      })

      it('keeps them when the oldest go as new ones come', async () => {
        const { setProps } = await open(410)
        const before = offset(123)

        await setProps({ lines: seq(105, 50) })
        await settle()

        expect(Math.abs(offset(123) - before)).toBeLessThan(1)
      })

      it('keeps them when older lines come as the newest go', async () => {
        const { setProps } = await open(410)
        const before = offset(123)

        await setProps({ lines: seq(96, 50) })
        await settle()

        expect(Math.abs(offset(123) - before)).toBeLessThan(1)
      })
    },
  )

  describe.skipIf(isJSDOM)('with a Virtualizer', () => {
    const open = async () => {
      const result = await render(<Windowed messages={seq(1, 300).map((each) => each.id)} />)
      await settle()
      await settle()
      return result
    }
    const ids = (first: number, count: number) => seq(first, count).map((each) => each.id)

    it('follows appends and a shrinking Viewport', async () => {
      const { setProps } = await open()
      expect(viewport().scrollTop).toBeGreaterThan(1000)

      await setProps({ messages: ids(1, 302) })
      await settle()
      expect(distance()).toBeLessThanOrEqual(1) // whole pixels in Firefox and WebKit
      expect(line(302)).toBeVisible()

      await setProps({ messages: ids(1, 302), viewportHeight: 90 })
      await settle()
      expect(distance()).toBeLessThanOrEqual(1) // whole pixels in Firefox and WebKit
      expect(following()).toBe(true)
    })

    it('follows from within endThreshold of the end', async () => {
      const { setProps } = await open()
      await scrollTo(viewport().scrollTop - 10)
      expect(following()).toBe(true)

      await setProps({ messages: ids(1, 301) })
      await settle()

      expect(distance()).toBeLessThanOrEqual(1) // whole pixels in Firefox and WebKit
    })

    it('counts what arrives while released without moving, and jumps to the end', async () => {
      const { setProps, user } = await open()
      await scrollTo(2000)
      expect(following()).toBe(false)

      await setProps({ messages: ids(1, 302) })
      await settle()

      expect(viewport().scrollTop).toBe(2000)
      expect(jump()).toHaveAttribute('data-count', '2')

      await user.click(jump())
      await settle()
      await settle()

      expect(distance()).toBeLessThanOrEqual(1) // whole pixels in Firefox and WebKit
      expect(line(302)).toBeVisible()
    })

    it('keeps the place on a prepend and says nothing of it or of rows mounted by scrolling', async () => {
      const { setProps } = await open()
      await scrollTo(2000)
      const offset = () =>
        line(105).getBoundingClientRect().top - viewport().getBoundingClientRect().top
      const before = offset()

      await setProps({ messages: [...ids(1000, 10), ...ids(1, 300)] })
      await settle()

      expect(Math.abs(offset() - before)).toBeLessThan(1)
      expect(viewport().scrollTop).toBeGreaterThan(2150)
      expect(queryJump()).not.toHaveAttribute('data-count')
      await realWait(1100)
      expect(said()).toEqual([])
    })

    it('says the count of rows added outside the window', async () => {
      const { setProps } = await open()
      await scrollTo(0)

      await setProps({ messages: ids(1, 302) })
      await settle()
      await realWait(1100)

      expect(said()).toEqual(['2 new messages'])
    })
  })
})
