import * as React from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createRenderer, isJSDOM } from '#test-utils'
import { act, fireEvent, screen, waitFor, within } from '@mui/internal-test-utils'
import { CSPProvider } from '@base-ui/react/csp-provider'
import { readAnnouncementBannerStorage } from '../../../../packages/ui-core/src/announcement-banner'
import { holdAnimation } from '../neutral/heldAnimation'
import { frames, perform, settle } from '../neutral/timing'
import { padding, useStickyLayout } from '../sticky/fixtures'
import {
  AnnouncementOnly,
  Banner,
  DEFAULT_KEY,
  ITEMS,
  KEY,
  OTHER_KEY,
  OUTAGE,
  Pinned,
  RELEASE,
  SURVEY,
  TEXT,
  addStyle,
  byId,
  clearStorage,
  close,
  focus,
  fromOtherTab,
  item,
  quiet,
  runScript,
  said,
  shown,
  storeInOtherTab,
  stored,
  storedCookie,
} from './fixtures'

/**
 * AnnouncementBanner: one message of a queue at a time, dismissal and where it is kept, focus after
 * it, the Status, the transition attributes and the server render with its script. Upstream has no
 * such component: the suite is the spec.
 */
describe('<AnnouncementBanner />', () => {
  const { render, renderToString } = createRenderer()

  afterEach(() => {
    vi.restoreAllMocks()
    clearStorage()
  })

  const expectShown = async (...values: string[]) => {
    await waitFor(() => expect(shown()).toEqual(values))
  }

  const expectFocus = async (element: () => Element) => {
    await waitFor(() => expect(document.activeElement).toBe(element()))
  }

  describe('markup', () => {
    it('renders a section for the Region and a native button for the Close', async () => {
      await render(<Banner />)
      await expectShown('outage')
      expect(byId('region').tagName).toBe('SECTION')
      expect(close('outage').tagName).toBe('BUTTON')
      expect(close('outage')).toHaveAttribute('type', 'button')
    })

    it('names the Region, and each message is a focusable group with its value', async () => {
      await render(<Banner />)
      await expectShown('outage')
      expect(screen.getByRole('region', { name: 'Announcements' })).toBe(byId('region'))
      expect(byId('root')).not.toHaveAttribute('role')
      for (const value of ['outage', 'release']) {
        expect(item(value)).toHaveAttribute('role', 'group')
        expect(item(value)).toHaveAttribute('tabindex', '-1')
        expect(item(value)).toHaveAttribute('data-value', value)
      }
      expect(close('outage')).toHaveAttribute('aria-label', 'Dismiss announcement')
    })

    it('gives the parts their data-slot, which the script finds them by', async () => {
      await render(<Banner />)
      expect(byId('root')).toHaveAttribute('data-slot', 'announcement-banner')
      expect(byId('region')).toHaveAttribute('data-slot', 'announcement-banner-region')
      expect(item('outage')).toHaveAttribute('data-slot', 'announcement-banner-item')
    })

    it('takes its texts from labels', async () => {
      await render(<Banner rootProps={{ labels: { region: 'News', close: 'Hide' } }} />)
      expect(byId('region')).toHaveAttribute('aria-label', 'News')
      expect(close('outage')).toHaveAttribute('aria-label', 'Hide')
    })

    it('hands className the state of each part', async () => {
      const state = (part: any) =>
        `current-${part.current} value-${part.value} status-${part.transitionStatus}`
      await render(<Banner itemProps={{ className: state }} closeProps={{ className: state }} />)
      await expectShown('outage')
      await waitFor(() =>
        expect(item('outage')).toHaveClass('current-true', 'value-outage', 'status-undefined'),
      )
      expect(item('release')).toHaveClass('current-false', 'value-release')
      expect(close('release')).toHaveClass('current-false', 'value-release')
    })

    it('dismisses from a Close rendered as another element, by keyboard', async () => {
      const { user } = await render(
        <Banner closeProps={{ render: <span />, nativeButton: false }} />,
      )
      await expectShown('outage')
      expect(close('outage').tagName).toBe('SPAN')
      expect(close('outage')).toHaveAttribute('role', 'button')
      await focus(close('outage'))
      await user.keyboard('{Enter}')
      await expectShown('release')
      await focus(close('release'))
      await user.keyboard(' ')
      await expectShown()
    })
  })

  describe('the queue', () => {
    it.each([
      { name: 'the higher priority', items: [RELEASE, OUTAGE], expected: 'outage' },
      {
        name: 'the first of equals',
        items: [{ value: 'release' }, { value: 'outage' }],
        expected: 'release',
      },
      {
        name: 'none above a negative one',
        items: [{ value: 'outage', priority: -1 }, RELEASE],
        expected: 'release',
      },
    ])('shows $name, one at a time', async ({ items, expected }) => {
      await render(<Banner items={items} />)
      await expectShown(expected)
      expect(byId('region')).not.toHaveAttribute('hidden')
    })

    it('shows the next message on each dismissal, then hides the Region', async () => {
      const { user } = await render(<Banner />)
      await expectShown('outage')
      await user.click(close('outage'))
      await expectShown('release')
      expect(byId('region')).not.toHaveAttribute('hidden')
      await user.click(close('release'))
      await expectShown()
      await waitFor(() => expect(byId('region')).toHaveAttribute('hidden'))
    })

    it('hides the Region for an empty queue', async () => {
      await render(<Banner items={[]} />)
      await waitFor(() => expect(byId('region')).toHaveAttribute('hidden'))
    })

    it('has no Close for a message that is not dismissible, and no stored id hides it', async () => {
      window.localStorage.setItem(KEY, '["outage"]')
      const actionsRef = { current: null as any }
      await render(
        <Banner
          items={[{ value: 'outage', priority: 1, dismissible: false }, RELEASE]}
          rootProps={{ actionsRef }}
        />,
      )
      await expectShown('outage')
      expect(within(item('outage')).queryByRole('button')).toBe(null)
      expect(close('release')).toHaveAttribute('aria-label', 'Dismiss announcement')
      await act(async () => actionsRef.current.dismiss('outage'))
      await quiet()
      expect(shown()).toEqual(['outage'])
    })

    it('skips an entry that has no Item, with a warning', async () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
      await render(<AnnouncementOnly items={[{ value: 'ghost', priority: 9 }, RELEASE]} />)
      await expectShown('release')
      await waitFor(() =>
        expect(warn.mock.calls.join('\n')).toContain('no Item with that `value` is rendered'),
      )
    })
  })

  describe('dismissing', () => {
    it('reports the ids oldest first with the reason', async () => {
      const onDismissedChange = vi.fn()
      const { user } = await render(<Banner rootProps={{ onDismissedChange }} />)
      await expectShown('outage')
      await user.click(close('outage'))
      await expectShown('release')
      await user.click(close('release'))
      await expectShown()
      expect(onDismissedChange.mock.calls.map(([ids, details]) => [ids, details.reason])).toEqual([
        [['outage'], 'close-press'],
        [['outage', 'release'], 'close-press'],
      ])
    })

    it('keeps the message and stores nothing when the change is canceled', async () => {
      const onDismissedChange = vi.fn((_: string[], details: any) => details.cancel())
      const { user } = await render(<Banner rootProps={{ onDismissedChange }} />)
      await expectShown('outage')
      await user.click(close('outage'))
      await quiet()
      expect(onDismissedChange).toHaveBeenCalledTimes(1)
      expect(shown()).toEqual(['outage'])
      expect(stored()).toBe(null)
    })

    it('starts from defaultDismissed', async () => {
      await render(<Banner rootProps={{ defaultDismissed: ['outage'] }} />)
      await expectShown('release')
    })

    it('leaves a controlled list to the app, and reads and stores nothing', async () => {
      window.localStorage.setItem(KEY, '["release"]')
      const onDismissedChange = vi.fn()
      const { user, setProps } = await render(
        <Banner rootProps={{ dismissed: [], onDismissedChange }} />,
      )
      await expectShown('outage')
      await user.click(close('outage'))
      await quiet()
      expect(onDismissedChange.mock.calls[0][0]).toEqual(['outage'])
      expect(shown()).toEqual(['outage'])
      await setProps({ rootProps: { dismissed: ['outage'], onDismissedChange } })
      await expectShown('release')
      expect(stored()).toBe('["release"]')
      await fromOtherTab('["outage","release"]')
      expect(onDismissedChange).toHaveBeenCalledTimes(1)
    })

    it('dismisses and resets through actionsRef, and lets go of it on unmount', async () => {
      const actionsRef = { current: null as any }
      const onDismissedChange = vi.fn()
      const { unmount } = await render(<Banner rootProps={{ actionsRef, onDismissedChange }} />)
      await expectShown('outage')
      await act(async () => actionsRef.current.dismiss('outage'))
      await expectShown('release')
      await act(async () => actionsRef.current.dismiss('release'))
      await expectShown()
      expect(stored()).toBe('["outage","release"]')
      await act(async () => actionsRef.current.reset('release'))
      await expectShown('release')
      expect(stored()).toBe('["outage"]')
      await act(async () => actionsRef.current.reset())
      await expectShown('outage')
      expect(stored()).toBe('[]')
      expect(onDismissedChange.mock.calls.map((call) => call[1].reason)).toEqual(
        Array(4).fill('imperative-action'),
      )
      unmount()
      await waitFor(() => expect(actionsRef.current).toBe(null))
    })
  })

  describe('storage', () => {
    it('keeps the dismissed ids across a remount', async () => {
      const first = await render(<Banner />)
      await expectShown('outage')
      await first.user.click(close('outage'))
      await waitFor(() => expect(stored()).toBe('["outage"]'))
      first.unmount()
      await render(<Banner />)
      await expectShown('release')
    })

    it('keeps them under `announcement-banner` by default', async () => {
      const { user } = await render(<Banner rootProps={{ storageKey: undefined }} />)
      await expectShown('outage')
      await user.click(close('outage'))
      await waitFor(() => expect(stored(DEFAULT_KEY)).toBe('["outage"]'))
    })

    it('applies the stored ids without reporting or writing them', async () => {
      window.localStorage.setItem(KEY, '["outage"]')
      const onDismissedChange = vi.fn()
      const write = vi.spyOn(Storage.prototype, 'setItem')
      await render(<Banner rootProps={{ onDismissedChange }} />)
      await expectShown('release')
      await quiet()
      expect(onDismissedChange).not.toHaveBeenCalled()
      expect(write).not.toHaveBeenCalled()
    })

    it.each([
      { name: 'not JSON', value: '{' },
      { name: 'not a list', value: '{"outage":true}' },
    ])('ignores a stored value that is $name', async ({ value }) => {
      window.localStorage.setItem(KEY, value)
      await render(<Banner rootProps={{ defaultDismissed: ['outage'] }} />)
      await expectShown('release')
    })

    it('shows and dismisses when storage throws', async () => {
      const fail = () => {
        throw new Error('blocked')
      }
      vi.spyOn(Storage.prototype, 'getItem').mockImplementation(fail)
      vi.spyOn(Storage.prototype, 'setItem').mockImplementation(fail)
      const { user } = await render(<Banner />)
      await expectShown('outage')
      await user.click(close('outage'))
      await expectShown('release')
    })

    it('keeps them in a cookie with storage="cookie"', async () => {
      const first = await render(<Banner rootProps={{ storage: 'cookie' }} />)
      await expectShown('outage')
      await first.user.click(close('outage'))
      await waitFor(() => expect(storedCookie()).toBe('["outage"]'))
      expect(stored()).toBe(null)
      first.unmount()
      await render(<Banner rootProps={{ storage: 'cookie' }} />)
      await expectShown('release')
    })

    it('keeps nothing with a storageKey of null', async () => {
      const write = vi.spyOn(Storage.prototype, 'setItem')
      const { user } = await render(<Banner rootProps={{ storageKey: null }} />)
      await expectShown('outage')
      await user.click(close('outage'))
      await expectShown('release')
      expect(write).not.toHaveBeenCalled()
      expect(stored(DEFAULT_KEY)).toBe(null)
    })

    it('takes a dismissal and a removal from another tab, and writes neither back', async () => {
      const onDismissedChange = vi.fn()
      await render(<Banner rootProps={{ onDismissedChange, defaultDismissed: ['release'] }} />)
      await expectShown('outage')
      const write = vi.spyOn(Storage.prototype, 'setItem')
      await fromOtherTab('["outage"]')
      await expectShown('release')
      await fromOtherTab(null)
      await expectShown('outage')
      expect(onDismissedChange.mock.calls.map(([ids, details]) => [ids, details.reason])).toEqual([
        [['outage'], 'storage'],
        [['release'], 'storage'],
      ])
      expect(write).not.toHaveBeenCalled()
    })

    it('ignores another key, and everything after unmount', async () => {
      const onDismissedChange = vi.fn()
      const { unmount } = await render(<Banner rootProps={{ onDismissedChange }} />)
      await expectShown('outage')
      await fromOtherTab('["outage"]', OTHER_KEY)
      await quiet()
      expect(shown()).toEqual(['outage'])
      unmount()
      await quiet()
      await fromOtherTab('["outage"]')
      expect(onDismissedChange).not.toHaveBeenCalled()
    })

    it('reads and keeps under another storageKey once it changes', async () => {
      window.localStorage.setItem(KEY, '["outage"]')
      window.localStorage.setItem(OTHER_KEY, '["release"]')
      const { user, setProps } = await render(<Banner />)
      await expectShown('release')
      await setProps({ rootProps: { storageKey: OTHER_KEY } })
      await expectShown('outage')
      await user.click(close('outage'))
      await expectShown()
      expect(stored(OTHER_KEY)).toBe('["release","outage"]')
      expect(stored()).toBe('["outage"]')
    })

    it('adds to what another tab stored before its event arrives', async () => {
      const { user } = await render(<Banner />)
      await expectShown('outage')
      storeInOtherTab('["release"]')
      await user.click(close('outage'))
      await expectShown()
      expect(stored()).toBe('["release","outage"]')
    })

    it('syncs a cookie with another document through a channel, without an echo', async () => {
      const onDismissedChange = vi.fn()
      const { user } = await render(<Banner rootProps={{ storage: 'cookie', onDismissedChange }} />)
      await expectShown('outage')
      const other = new BroadcastChannel(KEY)
      const received: unknown[] = []
      other.onmessage = (event) => received.push(event.data)
      try {
        await user.click(close('outage'))
        await waitFor(() => expect(received).toEqual(['["outage"]']))
        other.postMessage('["outage","release"]')
        await expectShown()
        await quiet()
        expect(received).toHaveLength(1)
        expect(onDismissedChange.mock.calls.map((call) => call[1].reason)).toEqual([
          'close-press',
          'storage',
        ])
      } finally {
        other.close()
      }
    })
  })

  describe('focus after dismissal', () => {
    it('goes to the next message, not to its Close', async () => {
      const { user } = await render(<Banner />)
      await expectShown('outage')
      await focus(close('outage'))
      await user.keyboard('{Enter}')
      await expectFocus(() => item('release'))
      await user.keyboard('{Enter}')
      await quiet()
      expect(shown()).toEqual(['release'])
    })

    it.each([
      { name: 'an element', option: () => byId('elsewhere') },
      { name: 'a ref', option: () => ({ current: byId('elsewhere') }) },
      { name: 'a getter', option: () => () => byId('elsewhere') },
    ])('goes to finalFocus after the last one, given as $name', async ({ option }) => {
      const items = [OUTAGE]
      const { user, setProps } = await render(<Banner items={items} />)
      await expectShown('outage')
      await setProps({ rootProps: { finalFocus: option() } })
      await focus(byId('before'))
      await focus(close('outage'))
      await user.keyboard('{Enter}')
      await expectFocus(() => byId('elsewhere'))
    })

    it('goes back to where it came from without finalFocus', async () => {
      const { user } = await render(<Banner />)
      await expectShown('outage')
      await focus(byId('before'))
      await focus(close('outage'))
      await user.keyboard('{Enter}')
      await expectFocus(() => item('release'))
      await focus(close('release'))
      await user.keyboard('{Enter}')
      await expectFocus(() => byId('before'))
    })

    it('goes to the next element after the banner when it came from nowhere', async () => {
      const { user } = await render(<Banner items={[OUTAGE]} />)
      await expectShown('outage')
      await focus(close('outage'))
      await user.keyboard('{Enter}')
      await expectFocus(() => byId('after'))
    })

    it('stays where it is after a press that never focused the message', async () => {
      await render(<Banner />)
      await expectShown('outage')
      await focus(byId('elsewhere'))
      await act(async () => {
        fireEvent.click(close('outage'))
      })
      await expectShown('release')
      await quiet()
      expect(document.activeElement).toBe(byId('elsewhere'))
    })

    it('moves to the next message when the app removes the focused one', async () => {
      const { setProps } = await render(<Banner />)
      await expectShown('outage')
      await focus(item('outage'))
      await setProps({ items: [RELEASE] })
      await expectFocus(() => item('release'))
      expect(shown()).toEqual(['release'])
    })

    it('goes back to where it came from after the app removed the focused one', async () => {
      const { user, setProps } = await render(<Banner />)
      await expectShown('outage')
      await focus(byId('before'))
      await focus(item('outage'))
      await setProps({ items: [RELEASE] })
      await expectFocus(() => item('release'))
      await focus(close('release'))
      await user.keyboard('{Enter}')
      await expectFocus(() => byId('before'))
    })

    it('moves when another tab dismisses the focused message', async () => {
      await render(<Banner />)
      await expectShown('outage')
      await focus(close('outage'))
      await fromOtherTab('["outage"]')
      await expectFocus(() => item('release'))
      await quiet()
      expect(said()).toBe('')
    })

    it('makes a more important arrival wait while the message holds focus', async () => {
      const { setProps } = await render(<Banner />)
      await expectShown('outage')
      await focus(close('outage'))
      await setProps({ items: [OUTAGE, RELEASE, SURVEY] })
      await quiet()
      expect(shown()).toEqual(['outage'])
      expect(document.activeElement).toBe(close('outage'))
      expect(said()).toBe('')
      await focus(byId('elsewhere'))
      await expectShown('survey')
      await waitFor(() => expect(said()).toBe(TEXT.survey))
      expect(document.activeElement).toBe(byId('elsewhere'))
    })
  })

  describe('the Status', () => {
    it('is a polite status outside the Region, empty after load', async () => {
      await render(<Banner />)
      await expectShown('outage')
      await quiet()
      const status = byId('status')
      expect(status).toHaveAttribute('role', 'status')
      expect(status).toHaveAttribute('aria-live', 'polite')
      expect(status).toHaveAttribute('aria-atomic', 'true')
      expect(byId('region').contains(status)).toBe(false)
      expect(said()).toBe('')
    })

    it('says the text of an arriving message without its Close', async () => {
      const { setProps } = await render(<Banner />)
      await expectShown('outage')
      await setProps({ items: [OUTAGE, RELEASE, SURVEY] })
      await waitFor(() => expect(said()).toBe(TEXT.survey))
      expect(shown()).toEqual(['survey'])
      expect(document.activeElement).toBe(document.body)
    })

    it('says `announcement` in place of the text', async () => {
      const { setProps } = await render(<Banner />)
      await expectShown('outage')
      await setProps({ items: [OUTAGE, RELEASE, { ...SURVEY, announcement: 'A new survey' }] })
      await waitFor(() => expect(said()).toBe('A new survey'))
    })

    it('says messages that the app adds to an empty queue', async () => {
      const { setProps } = await render(<Banner items={[]} />)
      await quiet()
      await setProps({ items: ITEMS })
      await waitFor(() => expect(said()).toBe(TEXT.outage))
    })

    it('says a message once', async () => {
      const { user, setProps } = await render(<Banner items={[RELEASE]} />)
      await expectShown('release')
      await setProps({ items: [RELEASE, OUTAGE] })
      await waitFor(() => expect(said()).toBe(TEXT.outage))
      await setProps({ items: [RELEASE, OUTAGE, SURVEY] })
      await waitFor(() => expect(said()).toBe(TEXT.survey))
      await user.click(close('survey'))
      await expectShown('outage')
      await quiet()
      expect(said()).toBe('')
    })

    it('says nothing for a message promoted by a dismissal or brought back by a reset', async () => {
      const actionsRef = { current: null as any }
      const { user } = await render(<Banner rootProps={{ actionsRef }} />)
      await expectShown('outage')
      await user.click(close('outage'))
      await expectShown('release')
      await quiet()
      expect(said()).toBe('')
      await focus(byId('elsewhere'))
      await act(async () => actionsRef.current.reset())
      await expectShown('outage')
      await quiet()
      expect(said()).toBe('')
    })

    it('says nothing when a remount shows a message', async () => {
      const first = await render(<Banner />)
      await expectShown('outage')
      first.unmount()
      await render(<Banner />)
      await expectShown('outage')
      await quiet()
      expect(said()).toBe('')
    })

    it('warns when a message arrives and there is no Status', async () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
      const { setProps } = await render(<Banner status={false} />)
      await expectShown('outage')
      expect(warn).not.toHaveBeenCalled()
      await setProps({ items: [OUTAGE, RELEASE, SURVEY] })
      await waitFor(() => expect(warn.mock.calls.join('\n')).toContain('there is no Status'))
    })
  })

  it('keeps a message that is reset while it leaves, with no second enter', async () => {
    const finish = holdAnimation('[data-testid="item-outage"][data-ending-style]')
    const actionsRef: { current: any } = { current: null }
    await render(<Banner rootProps={{ actionsRef }} />)
    await expectShown('outage')
    await frames(2)
    await perform(() => actionsRef.current.dismiss('outage'))
    await frames(2)
    expect(item('outage')).toHaveAttribute('data-ending-style')
    await perform(() => actionsRef.current.reset('outage'))
    await waitFor(() => expect(item('outage')).not.toHaveAttribute('data-ending-style'))
    const changes: (string | null)[] = []
    const observer = new MutationObserver((records) => {
      for (const { attributeName } of records) changes.push(attributeName)
    })
    observer.observe(item('outage'), { attributeFilter: ['hidden', 'data-starting-style'] })
    await perform(finish)
    await frames(3)
    observer.disconnect()
    expect(changes).toEqual([])
    expect(shown()).toEqual(['outage'])
  })

  describe.skipIf(isJSDOM)('transitions', () => {
    const MOTION =
      '[data-testid^="item-"]{opacity:1;transition:opacity 150ms}' +
      '[data-testid^="item-"][data-starting-style],[data-testid^="item-"][data-ending-style]{opacity:0}'

    beforeEach(() => {
      ;(globalThis as any).BASE_UI_ANIMATIONS_DISABLED = false
    })

    it('keeps a dismissed message, inert, until its transition ends', async () => {
      const remove = addStyle(MOTION)
      try {
        const { user } = await render(<Banner />)
        await expectShown('outage')
        await frames(2)
        expect(item('outage')).not.toHaveAttribute('data-ending-style')
        await focus(close('outage'))
        await user.keyboard('{Enter}')
        await waitFor(() => expect(item('outage')).toHaveAttribute('data-ending-style'))
        await waitFor(() => expect(item('outage')).toHaveAttribute('inert'))
        expect(item('outage')).not.toHaveAttribute('hidden')
        await expectFocus(() => item('release'))
        await expectShown('release')
        expect(item('outage')).not.toHaveAttribute('data-ending-style')
        expect(document.activeElement).toBe(item('release'))
      } finally {
        remove()
      }
    })

    it('starts an arriving message with data-starting-style', async () => {
      const remove = addStyle(MOTION)
      try {
        const { setProps } = await render(<Banner items={[RELEASE]} />)
        await expectShown('release')
        const started: boolean[] = []
        const observer = new MutationObserver(() => {
          const element = document.querySelector('[data-testid="item-survey"]')
          started.push(element?.hasAttribute('data-starting-style') ?? false)
        })
        observer.observe(byId('region'), { subtree: true, childList: true, attributes: true })
        await setProps({ items: [RELEASE, SURVEY] })
        await waitFor(() => expect(started).toContain(true))
        await waitFor(() => expect(item('survey')).not.toHaveAttribute('data-starting-style'))
        observer.disconnect()
      } finally {
        remove()
      }
    })
  })

  describe.skipIf(isJSDOM)('inside Sticky', () => {
    useStickyLayout()

    it('gives its height back to the header below once dismissed', async () => {
      const { user } = await render(<Pinned />)
      await expectShown('outage')
      const height = byId('strip').offsetHeight
      expect(height).toBeGreaterThan(0)
      await waitFor(() => expect(padding()[0]).toBe(`${height + 60}px`))
      expect(getComputedStyle(byId('header')).top).toBe(`${height}px`)
      await user.click(close('outage'))
      await expectShown('release')
      await user.click(close('release'))
      await expectShown()
      await waitFor(() => expect(getComputedStyle(byId('header')).top).toBe('0px'))
      await waitFor(() => expect(padding()[0]).toBe('60px'))
    })
  })

  describe('server rendering', () => {
    const serverRoot = (container: HTMLElement) =>
      container.querySelector('[data-testid="root"]') as HTMLElement
    const scriptOf = (container: HTMLElement) => container.querySelector('script')

    it('renders every message, hidden but for the current one', async () => {
      window.localStorage.setItem(KEY, '["outage"]')
      const { container } = await renderToString(<Banner />)
      expect(container.querySelectorAll('[data-slot="announcement-banner-item"]')).toHaveLength(2)
      expect(shown(container)).toEqual(['outage'])
      expect(container.querySelector('[data-testid="region"]')).not.toHaveAttribute('hidden')
      expect(container.querySelector('[data-testid="status"]')!.textContent).toBe('')
    })

    it('renders the script as the last child of the Root', async () => {
      const { container } = await renderToString(<Banner />)
      const script = serverRoot(container).lastElementChild!
      expect(script.tagName).toBe('SCRIPT')
      expect(script.textContent).toContain(`"${KEY}"`)
      expect(container.querySelectorAll('script')).toHaveLength(1)
    })

    it.each([
      { name: 'a cookie', rootProps: { storage: 'cookie' } },
      { name: 'no storage key', rootProps: { storageKey: null } },
      { name: 'a controlled list', rootProps: { dismissed: [] } },
    ])('renders no script with $name', async ({ rootProps }) => {
      const { container } = await renderToString(<Banner rootProps={rootProps} />)
      expect(shown(container)).toEqual(['outage'])
      expect(scriptOf(container)).toBe(null)
    })

    it('renders no script on a client render', async () => {
      const { container } = await render(<Banner />)
      expect(scriptOf(container)).toBe(null)
    })

    it('gives the script the nonce of the CSP provider', async () => {
      const { container } = await renderToString(
        <CSPProvider nonce="banner-nonce">
          <Banner />
        </CSPProvider>,
      )
      expect(scriptOf(container)).toHaveAttribute('nonce', 'banner-nonce')
    })

    it('lets no id end the script', async () => {
      const value = '</script><b data-injected></b>'
      const { container } = await renderToString(<Banner items={[{ value }]} />)
      expect(container.querySelectorAll('script')).toHaveLength(1)
      expect(scriptOf(container)!.textContent).not.toContain('</script')
      expect(container.querySelector('script ~ [data-injected]')).toBe(null)
    })

    it.each([
      { name: 'nothing dismissed', items: ITEMS, ids: [], expected: ['outage'] },
      { name: 'the first dismissed', items: ITEMS, ids: ['outage'], expected: ['release'] },
      { name: 'all dismissed', items: ITEMS, ids: ['outage', 'release'], expected: [] },
      {
        name: 'a stored id for a message that is not dismissible',
        items: [{ ...OUTAGE, dismissible: false }, RELEASE],
        ids: ['outage'],
        expected: ['outage'],
      },
    ])('the script and the client show the same with $name', async ({ items, ids, expected }) => {
      window.localStorage.setItem(KEY, JSON.stringify(ids))
      const { container } = await renderToString(<Banner items={items} />)
      runScript(scriptOf(container)!)
      expect(shown(container)).toEqual(expected)
      expect(container.querySelector('[data-testid="region"]')!.hasAttribute('hidden')).toBe(
        expected.length === 0,
      )
      container.remove()
      await render(<Banner items={items} />)
      await expectShown(...expected)
    })

    it.each([
      { name: 'one dismissed', ids: '["outage"]', expected: ['release'] },
      { name: 'all dismissed', ids: '["outage","release"]', expected: [] as string[] },
    ])(
      'hydrates after the script with $name, without a warning or a frame of the old message',
      async ({ ids, expected }) => {
        window.localStorage.setItem(KEY, ids)
        const onDismissedChange = vi.fn()
        const { container, hydrate } = await renderToString(
          <CSPProvider nonce="banner-nonce">
            <Banner rootProps={{ onDismissedChange }} />
          </CSPProvider>,
        )
        runScript(scriptOf(container)!)
        expect(shown(container)).toEqual(expected)
        const painted: string[] = []
        let sampling = true
        const sample = () => {
          if (sampling) {
            painted.push(shown(container).join())
            requestAnimationFrame(sample)
          }
        }
        requestAnimationFrame(sample)
        const warn = vi.spyOn(console, 'warn')
        const error = vi.spyOn(console, 'error')
        await hydrate()
        await settle()
        await frames(3)
        sampling = false
        expect(painted.length).toBeGreaterThan(0)
        expect(new Set(painted)).toEqual(new Set([expected.join()]))
        expect(warn).not.toHaveBeenCalled()
        expect(error).not.toHaveBeenCalled()
        expect(onDismissedChange).not.toHaveBeenCalled()
        expect(said()).toBe('')
      },
    )

    it.each([
      { name: 'another message', ids: '["outage"]', painted: ['release'] },
      { name: 'no message', ids: '["outage","release"]', painted: [] as string[] },
    ])(
      'hydrates after a reset in another tab, when the script had shown $name',
      async ({ ids, painted }) => {
        window.localStorage.setItem(KEY, ids)
        const { container, hydrate } = await renderToString(<Banner />)
        runScript(scriptOf(container)!)
        expect(shown(container)).toEqual(painted)
        storeInOtherTab('[]')
        await hydrate()
        await settle()
        expect(shown(container)).toEqual(['outage'])
        expect(byId('region')).not.toHaveAttribute('hidden')
      },
    )

    it('dismisses after hydration', async () => {
      const { hydrate } = await renderToString(<Banner />)
      await hydrate()
      await act(async () => {
        fireEvent.click(close('outage'))
      })
      await expectShown('release')
      expect(stored()).toBe('["outage"]')
    })

    it('renders and hydrates what the server read from the cookie', async () => {
      document.cookie = `${KEY}=${encodeURIComponent('["outage"]')}; path=/`
      const defaultDismissed = readAnnouncementBannerStorage(document.cookie, KEY)
      const { container, hydrate } = await renderToString(
        <Banner rootProps={{ storage: 'cookie', defaultDismissed }} />,
      )
      expect(shown(container)).toEqual(['release'])
      const error = vi.spyOn(console, 'error')
      await hydrate()
      await quiet()
      expect(shown(container)).toEqual(['release'])
      expect(error).not.toHaveBeenCalled()
      expect(said()).toBe('')
    })
  })
})
