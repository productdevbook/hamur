import { afterEach, beforeEach, describe, expect, it, onTestFinished, vi } from 'vitest'
import { createRenderer, isJSDOM } from '#test-utils'
import { act } from '@mui/internal-test-utils'
import { realWait, tick } from '../neutral/timing'
import type { Politeness } from './fixtures'
import {
  Basic,
  CLEAR_DELAY,
  DECLARATIONS,
  HIDDEN_TEXT,
  LiveAnnouncer,
  MARKER,
  MOUNT_DELAY,
  NativeModal,
  Scene,
  ShadowContent,
  Siblings,
  HostPage,
  WithModalDialog,
  announce,
  byTestId,
  createShadowHost,
  heard,
  messages,
  ported,
  region,
  serialize,
  snapshot,
} from './fixtures'

const ATTRIBUTES = ['role', 'hidden', 'inert', 'tabindex']
const MISSING_WARNING = /announce\(\) was called with no LiveAnnouncer mounted/

const REGIONS = [
  { name: 'polite', politeness: 'polite', index: 0, role: 'status' },
  { name: 'assertive', politeness: 'assertive', index: 1, role: 'alert' },
] as const

const POLITENESS = [{ politeness: 'polite' }, { politeness: 'assertive' }] as const

/** A call made in its own task: the microtask that writes it has run when this resolves. */
const say = (message: string, options?: { politeness?: Politeness }) =>
  act(async () => {
    announce(message, options)
  })

/** Focus moved by the test, with the starting state asserted by the caller. */
const focus = (id: string) =>
  act(async () => {
    byTestId(id).focus()
  })

function useClock() {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date', 'performance'] })
  })
  afterEach(() => {
    vi.useRealTimers()
  })
}

describe.skipIf(!ported)('<LiveAnnouncer />', () => {
  const { render, renderToString } = createRenderer()

  describe('markup', () => {
    it('renders a div that holds the two regions and nothing else', async () => {
      await render(<Basic />)

      const container = byTestId('announcer')
      expect(container.tagName).toBe('DIV')
      expect(container.children).toHaveLength(2)
      expect(container.textContent).toBe('')
    })

    it.each(REGIONS)(
      'renders the $name region as a div with $role, aria-live, aria-atomic and data-slot, empty',
      async ({ politeness, index, role }) => {
        await render(<Basic />)

        const element = byTestId('announcer').children[index]
        expect(element.tagName).toBe('DIV')
        expect(element.getAttribute('role')).toBe(role)
        expect(element.getAttribute('aria-live')).toBe(politeness)
        expect(element.getAttribute('aria-atomic')).toBe('true')
        expect(element.getAttributeNames().toSorted()).toEqual([
          'aria-atomic',
          'aria-live',
          'data-slot',
          'role',
        ])
        expect(element.getAttribute('data-slot')).toBe(`live-announcer-${politeness}`)
        expect(element).toBeEmptyDOMElement()
      },
    )

    it('writes no role, aria, hidden, inert or tabindex on the container', async () => {
      await render(<Basic />)
      const container = byTestId('announcer')

      for (const name of ATTRIBUTES) {
        expect(container.hasAttribute(name)).toBe(false)
      }
      expect(container.getAttributeNames().filter((name) => name.startsWith('aria-'))).toEqual([])
    })

    it('writes no data attribute of its own but data-slot', async () => {
      await render(<Basic />)

      expect(
        byTestId('announcer')
          .getAttributeNames()
          .filter((name) => name.startsWith('data-'))
          .toSorted(),
      ).toEqual(['data-slot', 'data-testid'])
      expect(byTestId('announcer').getAttribute('data-slot')).toBe('live-announcer')
    })

    it('passes the app attributes to the container', async () => {
      await render(<Basic id="announcer-id" lang="tr" data-extra="yes" />)

      expect(byTestId('announcer')).toHaveAttribute('id', 'announcer-id')
      expect(byTestId('announcer')).toHaveAttribute('lang', 'tr')
      expect(byTestId('announcer')).toHaveAttribute('data-extra', 'yes')
    })

    it('gives the ref the container', async () => {
      let node: unknown = null
      await render(
        <LiveAnnouncer
          data-testid="announcer"
          ref={(element: unknown) => {
            if (element) {
              node = element
            }
          }}
        />,
      )

      expect(node).toBe(byTestId('announcer'))
    })

    it('does not render the children the app passes', async () => {
      await render(
        <Basic>
          <span data-testid="child">Hello</span>
        </Basic>,
      )

      expect(byTestId('announcer').children).toHaveLength(2)
      expect(byTestId('announcer').textContent).toBe('')
      expect(document.querySelector('[data-testid="child"]')).toBe(null)
    })

    it('renders another element through render and keeps the regions and the style', async () => {
      await render(<Basic render={<section className="styled" />} />)

      const container = byTestId('announcer')
      expect(container.tagName).toBe('SECTION')
      expect(container).toHaveClass('styled')
      expect(container.style.cssText).toBe(HIDDEN_TEXT)
      expect(region('polite').getAttribute('role')).toBe('status')
      expect(region('assertive').getAttribute('role')).toBe('alert')
    })
  })

  describe('hidden style', () => {
    it('writes the nine hidden declarations, in order, on the container', async () => {
      await render(<Basic />)

      expect(byTestId('announcer').style.cssText).toBe(HIDDEN_TEXT)
    })

    it.each(REGIONS)('writes no style on the $name region', async ({ politeness }) => {
      await render(<Basic />)

      expect(region(politeness).hasAttribute('style')).toBe(false)
    })

    it('adds the app style after the hidden declarations', async () => {
      await render(<Basic style={{ color: 'red' }} />)

      expect(byTestId('announcer').style.cssText).toBe(
        serialize(`${DECLARATIONS.join('; ')};`, { color: 'red' }),
      )
    })

    it('lets the app style override one declaration and keeps the rest', async () => {
      await render(<Basic style={{ position: 'static' }} />)

      expect(byTestId('announcer').style.cssText).toBe(
        serialize(`${DECLARATIONS.join('; ')};`, { position: 'static' }),
      )
    })

    it('adds the className', async () => {
      await render(<Basic className="announcer-extra" />)

      expect(byTestId('announcer')).toHaveClass('announcer-extra')
    })

    it('calls the className and style functions with an empty state', async () => {
      const className = vi.fn(() => 'from-function')
      const style = vi.fn(() => ({ color: 'blue' }))
      await render(<Basic className={className} style={style} />)

      expect(byTestId('announcer')).toHaveClass('from-function')
      expect(className.mock.calls.at(-1)![0]).toEqual({})
      expect(style.mock.calls.at(-1)![0]).toEqual({})
    })
  })

  describe('announcing', () => {
    useClock()

    describe('politeness', () => {
      it.each([
        { name: 'no options', options: undefined, written: 'polite', other: 'assertive' },
        {
          name: 'polite',
          options: { politeness: 'polite' },
          written: 'polite',
          other: 'assertive',
        },
        {
          name: 'assertive',
          options: { politeness: 'assertive' },
          written: 'assertive',
          other: 'polite',
        },
      ] as const)(
        'writes the message into the $written region and nothing into the other for $name',
        async ({ options, written, other }) => {
          await render(<Basic />)
          await tick(MOUNT_DELAY)
          let before: Record<string, (string | null)[]> = {}

          await act(async () => {
            announce('Saved', options)
            before = {
              polite: messages(region('polite')),
              assertive: messages(region('assertive')),
            }
          })

          expect(before).toEqual({ polite: [], assertive: [] })
          expect(messages(region(written))).toEqual(['Saved'])
          expect(messages(region(other))).toEqual([])
        },
      )
    })

    describe('ignored messages', () => {
      it.each([
        { name: 'an empty string', message: '' },
        { name: 'a string of spaces', message: '  ' },
        { name: 'a string of whitespace characters', message: ' \n\t ' },
      ])('writes nothing and warns nothing for $name', async ({ message }) => {
        await render(<Basic />)
        await tick(MOUNT_DELAY)

        await expect(async () => {
          await say(message)
          await say(message, { politeness: 'assertive' })
        }).not.toWarnDev()

        expect(messages(region('polite'))).toEqual([])
        expect(messages(region('assertive'))).toEqual([])
      })
    })

    describe('messages in one task', () => {
      it('writes one div per message, in the order of the calls', async () => {
        await render(<Basic />)
        await tick(MOUNT_DELAY)

        await act(async () => {
          announce('A')
          announce('B')
          announce('C')
        })

        expect(messages(region('polite'))).toEqual(['A', 'B', 'C'])
        expect(Array.from(region('polite').children).map((child) => child.tagName)).toEqual([
          'DIV',
          'DIV',
          'DIV',
        ])
      })

      it('writes an identical message once', async () => {
        await render(<Basic />)
        await tick(MOUNT_DELAY)

        await act(async () => {
          announce('A')
          announce('A')
        })

        expect(messages(region('polite'))).toEqual(['A'])
      })

      it('sends a polite and an assertive message each to its own region', async () => {
        await render(<Basic />)
        await tick(MOUNT_DELAY)

        await act(async () => {
          announce('Polite one')
          announce('Assertive one', { politeness: 'assertive' })
          announce('Polite two')
        })

        expect(messages(region('polite'))).toEqual(['Polite one', 'Polite two'])
        expect(messages(region('assertive'))).toEqual(['Assertive one'])
      })
    })

    describe('messages in later tasks', () => {
      it.each(POLITENESS)(
        'replaces the earlier message of the $politeness region with the later one',
        async ({ politeness }) => {
          await render(<Basic />)
          await tick(MOUNT_DELAY)

          await say('A', { politeness })
          expect(messages(region(politeness))).toEqual(['A'])
          await say('B', { politeness })

          expect(messages(region(politeness))).toEqual(['B'])
        },
      )

      it('replaces the earlier batch with the later one', async () => {
        await render(<Basic />)
        await tick(MOUNT_DELAY)

        await act(async () => {
          announce('A')
          announce('B')
        })
        await say('C')

        expect(messages(region('polite'))).toEqual(['C'])
      })
    })

    describe('repeats', () => {
      it.each(POLITENESS)(
        'appends U+2060 to the same message in a later task, and drops it the time after, in the $politeness region',
        async ({ politeness }) => {
          await render(<Basic />)
          await tick(MOUNT_DELAY)

          await say('Saved', { politeness })
          expect(messages(region(politeness))).toEqual(['Saved'])
          await say('Saved', { politeness })
          expect(messages(region(politeness))).toEqual([`Saved${MARKER}`])
          await say('Saved', { politeness })
          expect(messages(region(politeness))).toEqual(['Saved'])
          await say('Saved', { politeness })

          expect(messages(region(politeness))).toEqual([`Saved${MARKER}`])
        },
      )

      it('marks the last message of a repeated batch', async () => {
        await render(<Basic />)
        await tick(MOUNT_DELAY)
        await act(async () => {
          announce('A')
          announce('B')
        })

        await act(async () => {
          announce('A')
          announce('B')
        })

        expect(messages(region('polite'))).toEqual(['A', `B${MARKER}`])
      })

      it('does not mark a message that differs from the last one', async () => {
        await render(<Basic />)
        await tick(MOUNT_DELAY)
        await say('Saved')

        await say('Saved again')

        expect(messages(region('polite'))).toEqual(['Saved again'])
      })

      it('keeps the two regions apart: the same text in the other region is not a repeat', async () => {
        await render(<Basic />)
        await tick(MOUNT_DELAY)
        await say('Saved')

        await say('Saved', { politeness: 'assertive' })

        expect(messages(region('assertive'))).toEqual(['Saved'])
        expect(messages(region('polite'))).toEqual(['Saved'])
      })

      it('writes the same message plain after the 7000 ms clear', async () => {
        await render(<Basic />)
        await tick(MOUNT_DELAY)
        await say('Saved')
        await tick(CLEAR_DELAY)
        expect(messages(region('polite'))).toEqual([])

        await say('Saved')

        expect(messages(region('polite'))).toEqual(['Saved'])
      })
    })

    describe('clearing', () => {
      it.each(POLITENESS)(
        'empties the $politeness region 7000 ms after a write, and not before',
        async ({ politeness }) => {
          await render(<Basic />)
          await tick(MOUNT_DELAY)
          await say('Saved', { politeness })

          await tick(CLEAR_DELAY - 1)
          expect(messages(region(politeness))).toEqual(['Saved'])
          await tick(1)

          expect(messages(region(politeness))).toEqual([])
        },
      )

      it('restarts the timer with each write', async () => {
        await render(<Basic />)
        await tick(MOUNT_DELAY)
        await say('A')
        await tick(5000)
        await say('B')

        await tick(CLEAR_DELAY - 1)
        expect(messages(region('polite'))).toEqual(['B'])
        await tick(1)

        expect(messages(region('polite'))).toEqual([])
      })

      it('clears the two regions independently', async () => {
        await render(<Basic />)
        await tick(MOUNT_DELAY)
        await say('Polite')
        await tick(3000)
        await say('Assertive', { politeness: 'assertive' })

        await tick(CLEAR_DELAY - 3000)
        expect(messages(region('polite'))).toEqual([])
        expect(messages(region('assertive'))).toEqual(['Assertive'])
        await tick(3000)

        expect(messages(region('assertive'))).toEqual([])
      })

      it('removes the messages and leaves the regions in place', async () => {
        await render(<Basic />)
        await tick(MOUNT_DELAY)
        const polite = region('polite')
        await say('Saved')

        await tick(CLEAR_DELAY)

        expect(region('polite')).toBe(polite)
        expect(polite).toBeEmptyDOMElement()
        expect(polite.getAttribute('role')).toBe('status')
      })
    })

    describe('a new part', () => {
      it.each(POLITENESS)(
        'holds a message sent right after the mount until 200 ms, in the $politeness region',
        async ({ politeness }) => {
          await render(<Basic />)

          await say('Saved', { politeness })
          expect(messages(region(politeness))).toEqual([])
          await tick(MOUNT_DELAY - 1)
          expect(messages(region(politeness))).toEqual([])
          await tick(1)

          expect(messages(region(politeness))).toEqual(['Saved'])
        },
      )

      it.each([{ age: 1 }, { age: 100 }, { age: 199 }])(
        'holds a message sent $age ms after the mount until 200 ms after the mount',
        async ({ age }) => {
          await render(<Basic />)
          await tick(age)

          await say('Saved')
          expect(messages(region('polite'))).toEqual([])
          await tick(MOUNT_DELAY - age - 1)
          expect(messages(region('polite'))).toEqual([])
          await tick(1)

          expect(messages(region('polite'))).toEqual(['Saved'])
        },
      )

      it.each([{ age: 200 }, { age: 1000 }])(
        'writes a message sent $age ms after the mount in the microtask',
        async ({ age }) => {
          await render(<Basic />)
          await tick(age)

          await say('Saved')

          expect(messages(region('polite'))).toEqual(['Saved'])
        },
      )

      it('puts the messages sent while it holds into the same write, in order', async () => {
        await render(<Basic />)
        await say('A')
        await tick(100)
        await say('B')
        expect(messages(region('polite'))).toEqual([])

        await tick(MOUNT_DELAY - 100 - 1)
        expect(messages(region('polite'))).toEqual([])
        await tick(1)

        expect(messages(region('polite'))).toEqual(['A', 'B'])
      })

      it('holds the two regions on their own batches', async () => {
        await render(<Basic />)
        await say('Polite')
        await say('Assertive', { politeness: 'assertive' })

        await tick(MOUNT_DELAY)

        expect(messages(region('polite'))).toEqual(['Polite'])
        expect(messages(region('assertive'))).toEqual(['Assertive'])
      })

      it('starts the 7000 ms clear at the write, not at the call', async () => {
        await render(<Basic />)
        await say('Saved')
        await tick(MOUNT_DELAY)
        expect(messages(region('polite'))).toEqual(['Saved'])

        await tick(CLEAR_DELAY - 1)
        expect(messages(region('polite'))).toEqual(['Saved'])
        await tick(1)

        expect(messages(region('polite'))).toEqual([])
      })
    })

    describe('no part mounted', () => {
      it('warns once in development and writes nothing', async () => {
        await expect(async () => {
          await say('Saved')
        }).toWarnDev(MISSING_WARNING)

        await expect(async () => {
          await say('Saved')
          await say('Failed', { politeness: 'assertive' })
        }).not.toWarnDev()
      })

      it('does not keep the message for a part that mounts later', async () => {
        await expect(async () => {
          await say('Saved')
        }).toWarnDev(MISSING_WARNING)

        await render(<Basic />)
        await tick(CLEAR_DELAY)

        expect(messages(region('polite'))).toEqual([])
        expect(messages(region('assertive'))).toEqual([])
      })

      it('warns when the only part has unmounted', async () => {
        const { unmount } = await render(<Basic />)
        await tick(MOUNT_DELAY)
        await say('Saved')
        unmount()

        await expect(async () => {
          await say('Saved')
        }).toWarnDev(MISSING_WARNING)
      })

      it('does not warn when a part is mounted', async () => {
        await render(<Basic />)
        await tick(MOUNT_DELAY)

        await expect(async () => {
          await say('Saved')
        }).not.toWarnDev()
      })
    })

    describe('which part', () => {
      it.each([
        { name: 'the root part mounted first', first: { root: true, section: false } },
        { name: 'the section part mounted first', first: { root: false, section: true } },
      ])(
        'sends the message to the part sharing the section with the focused button, with $name',
        async ({ first }) => {
          const { setProps } = await render(<Scene {...first} />)
          await tick(1000)
          await setProps({ root: true, section: true })
          await tick(1000)
          await focus('in-section')
          expect(byTestId('in-section')).toHaveFocus()

          await say('Saved')

          expect(heard(['root-announcer', 'section-announcer'])).toEqual({
            'root-announcer': [],
            'section-announcer': ['Saved'],
          })
        },
      )

      it('prefers the focused frame over the part beside the frame', async () => {
        await render(
          <section>
            <Basic />
            <iframe title="Editor" data-testid="frame" />
          </section>,
        )
        const frame = byTestId('frame') as HTMLIFrameElement
        const doc = frame.contentDocument!
        const { container } = await render(<LiveAnnouncer data-testid="inside-announcer" />)
        doc.body.append(container)
        const button = doc.body.appendChild(doc.createElement('button'))
        await tick(1000)
        button.focus()
        expect(doc.activeElement).toBe(button)
        await say('Inside')
        expect(doc.querySelector('[role="status"]')!.textContent).toBe('Inside')
        expect(messages(region('polite'))).toEqual([])
      })

      it('speaks beside a focused frame that has no announcer', async () => {
        await render(
          <section>
            <Basic />
            <iframe title="Editor" data-testid="frame" />
          </section>,
        )
        const doc = (byTestId('frame') as HTMLIFrameElement).contentDocument!
        const button = doc.body.appendChild(doc.createElement('button'))
        await tick(1000)
        button.focus()
        expect(doc.activeElement).toBe(button)
        await say('Saved')
        expect(messages(region('polite'))).toEqual(['Saved'])
      })

      it('sends the message to the root part when focus is outside the section', async () => {
        await render(<Scene />)
        await tick(1000)
        await focus('outside')
        expect(byTestId('outside')).toHaveFocus()

        await say('Saved')

        expect(heard(['root-announcer', 'section-announcer'])).toEqual({
          'root-announcer': ['Saved'],
          'section-announcer': [],
        })
      })

      it('sends a message of each politeness to the same part', async () => {
        await render(<Scene />)
        await tick(1000)
        await focus('in-section')

        await say('Saved')
        await say('Failed', { politeness: 'assertive' })

        expect(heard(['section-announcer'], 'polite')).toEqual({ 'section-announcer': ['Saved'] })
        expect(heard(['section-announcer'], 'assertive')).toEqual({
          'section-announcer': ['Failed'],
        })
        expect(heard(['root-announcer'], 'assertive')).toEqual({ 'root-announcer': [] })
      })

      it('follows the focus from one call to the next', async () => {
        await render(<Scene />)
        await tick(1000)
        await focus('in-section')
        await say('Inside')
        await focus('outside')

        await say('Outside')

        expect(heard(['root-announcer', 'section-announcer'])).toEqual({
          'root-announcer': ['Outside'],
          'section-announcer': ['Inside'],
        })
      })

      it.each([
        { name: 'a mounted before b', first: { a: true, b: false }, winner: 'b-announcer' },
        { name: 'b mounted before a', first: { a: false, b: true }, winner: 'a-announcer' },
      ])(
        'sends the message to the most recently mounted of two equally near parts, with $name',
        async ({ first, winner }) => {
          const { setProps } = await render(<Siblings {...first} />)
          await tick(1000)
          await setProps({ a: true, b: true })
          await tick(1000)
          await focus('c-button')
          expect(byTestId('c-button')).toHaveFocus()

          await say('Saved')

          const ids = ['a-announcer', 'b-announcer']
          expect(heard(ids)).toEqual(
            Object.fromEntries(ids.map((id) => [id, id === winner ? ['Saved'] : []])),
          )
        },
      )

      it.each([
        { name: 'a mounted before b', first: { a: true, b: false }, winner: 'b-announcer' },
        { name: 'b mounted before a', first: { a: false, b: true }, winner: 'a-announcer' },
      ])(
        'sends the message to the most recently mounted part when nothing is focused, with $name',
        async ({ first, winner }) => {
          const { setProps } = await render(<Siblings {...first} />)
          await tick(1000)
          await setProps({ a: true, b: true })
          await tick(1000)
          expect(document.activeElement).toBe(document.body)

          await say('Saved')

          const ids = ['a-announcer', 'b-announcer']
          expect(heard(ids)).toEqual(
            Object.fromEntries(ids.map((id) => [id, id === winner ? ['Saved'] : []])),
          )
        },
      )

      it('follows slotted focus to the nearest region in the shadow tree', async () => {
        const shadow = createShadowHost()
        onTestFinished(shadow.remove)
        const button = shadow.host.appendChild(document.createElement('button'))
        const other = shadow.shadowRoot.appendChild(document.createElement('div'))
        shadow.container.append(document.createElement('slot'))
        const nearby = shadow.container.appendChild(document.createElement('div'))
        await render(<LiveAnnouncer />, { container: nearby })
        await render(<LiveAnnouncer />, { container: other })
        await tick(1000)
        button.focus()
        expect(document.activeElement).toBe(button)
        await say('Saved')
        expect(messages(nearby.querySelector('[role=status]')!)).toEqual(['Saved'])
        expect(messages(other.querySelector('[role=status]')!)).toEqual([])
      })

      it('sends the message to the part beside the focus when it has no attribute that hides it', async () => {
        await render(<Scene />)
        await tick(1000)
        await focus('in-section')

        await say('Saved')

        expect(heard(['root-announcer', 'section-announcer'])).toEqual({
          'root-announcer': [],
          'section-announcer': ['Saved'],
        })
      })

      it.each([
        { name: 'hidden', attribute: 'hidden', value: '' },
        { name: 'inert', attribute: 'inert', value: '' },
        { name: 'aria-hidden', attribute: 'aria-hidden', value: 'true' },
      ])(
        'skips a part inside an element with $name although focus is beside it',
        async ({ attribute, value }) => {
          await render(<Scene />)
          await tick(1000)
          await focus('in-section')
          expect(byTestId('in-section')).toHaveFocus()
          byTestId('section-wrapper').setAttribute(attribute, value)

          await say('Saved')

          expect(heard(['root-announcer', 'section-announcer'])).toEqual({
            'root-announcer': ['Saved'],
            'section-announcer': [],
          })
        },
      )

      it('skips a part whose container has aria-hidden itself', async () => {
        await render(<Scene />)
        await tick(1000)
        await focus('in-section')
        byTestId('section-announcer').setAttribute('aria-hidden', 'true')

        await say('Saved')

        expect(heard(['root-announcer', 'section-announcer'])).toEqual({
          'root-announcer': ['Saved'],
          'section-announcer': [],
        })
      })

      it('sends the message to the part again once the attribute is removed', async () => {
        await render(<Scene />)
        await tick(1000)
        await focus('in-section')
        byTestId('section-wrapper').setAttribute('inert', '')
        await say('First')
        expect(heard(['section-announcer'])).toEqual({ 'section-announcer': [] })
        byTestId('section-wrapper').removeAttribute('inert')

        await say('Second')

        expect(heard(['root-announcer', 'section-announcer'])).toEqual({
          'root-announcer': ['First'],
          'section-announcer': ['Second'],
        })
      })

      it('never sends a message to a part that has unmounted', async () => {
        const { setProps } = await render(<Scene />)
        await tick(1000)
        await focus('in-section')
        await setProps({ section: false })
        expect(byTestId('in-section')).toHaveFocus()
        expect(document.querySelector('[data-testid="section-announcer"]')).toBe(null)

        await say('Saved')

        expect(heard(['root-announcer'])).toEqual({ 'root-announcer': ['Saved'] })
      })

      it('sends the message to the part in the open shadow root when focus is inside it', async () => {
        const shadow = createShadowHost()
        onTestFinished(shadow.remove)
        const inShadow = (id: string) =>
          shadow.shadowRoot.querySelector(`[data-testid="${id}"]`) as HTMLElement
        await render(<ShadowContent />, { container: shadow.container })
        await render(<LiveAnnouncer data-testid="document-announcer" />)
        await tick(1000)
        await act(async () => {
          inShadow('shadow-button').focus()
        })
        expect(shadow.shadowRoot.activeElement).toBe(inShadow('shadow-button'))

        await say('Saved')

        expect(messages(inShadow('shadow-announcer').children[0])).toEqual(['Saved'])
        expect(messages(region('polite', 'document-announcer'))).toEqual([])
      })

      it('warns instead of writing when the only part has left the document without unmounting', async () => {
        const { container } = await render(<Basic />)
        await tick(1000)
        const polite = region('polite')
        container.remove()
        expect(polite.isConnected).toBe(false)

        await expect(async () => {
          await say('Saved')
        }).toWarnDev(MISSING_WARNING)

        expect(messages(polite)).toEqual([])
      })

      it('sends the message to the part in the same section as the focus when both parts are in one shadow root', async () => {
        const shadow = createShadowHost()
        onTestFinished(shadow.remove)
        const inShadow = (id: string) =>
          shadow.shadowRoot.querySelector(`[data-testid="${id}"]`) as HTMLElement
        const { setProps } = await render(<Scene root={false} />, { container: shadow.container })
        await tick(1000)
        await setProps({ root: true })
        await tick(1000)
        await act(async () => {
          inShadow('in-section').focus()
        })
        expect(shadow.shadowRoot.activeElement).toBe(inShadow('in-section'))

        await say('Saved')

        expect(messages(inShadow('section-announcer').children[0])).toEqual(['Saved'])
        expect(messages(inShadow('root-announcer').children[0])).toEqual([])
      })

      it('counts a shadow host as part of the document when comparing which part is nearer', async () => {
        const { setProps } = await render(<HostPage root={false} />)
        const shadow = createShadowHost()
        onTestFinished(shadow.remove)
        byTestId('host').append(shadow.host)
        await render(<LiveAnnouncer data-testid="shadow-announcer" />, {
          container: shadow.container,
        })
        await tick(1000)
        await setProps({ root: true })
        await tick(1000)
        await focus('page-button')
        expect(byTestId('page-button')).toHaveFocus()

        await say('Saved')

        expect(
          messages(
            shadow.shadowRoot.querySelector('[data-testid="shadow-announcer"]')!.children[0],
          ),
        ).toEqual(['Saved'])
        expect(heard(['root-announcer'])).toEqual({ 'root-announcer': [] })
      })

      it('sends the message to the part in the document when focus is outside the shadow root', async () => {
        const shadow = createShadowHost()
        onTestFinished(shadow.remove)
        const inShadow = (id: string) =>
          shadow.shadowRoot.querySelector(`[data-testid="${id}"]`) as HTMLElement
        await render(<ShadowContent />, { container: shadow.container })
        await render(
          <div>
            <LiveAnnouncer data-testid="document-announcer" />
            <button type="button" data-testid="document-button">
              Document
            </button>
          </div>,
        )
        await tick(1000)
        await focus('document-button')
        expect(byTestId('document-button')).toHaveFocus()

        await say('Saved')

        expect(messages(region('polite', 'document-announcer'))).toEqual(['Saved'])
        expect(messages(inShadow('shadow-announcer').children[0])).toEqual([])
      })
    })

    describe('native modal', () => {
      it.skipIf(isJSDOM)(
        'sends the message to the part inside a dialog opened with showModal() while focus is in it, and to the root part after it closes',
        async () => {
          await render(<NativeModal />)
          await tick(1000)
          const dialog = byTestId('dialog') as HTMLDialogElement
          await act(async () => {
            dialog.showModal()
          })
          await focus('dialog-button')
          expect(dialog.open).toBe(true)
          expect(byTestId('dialog-button')).toHaveFocus()

          await say('Saved')

          expect(heard(['root-announcer', 'dialog-announcer'])).toEqual({
            'root-announcer': [],
            'dialog-announcer': ['Saved'],
          })

          await act(async () => {
            dialog.close()
          })
          await focus('page-button')
          expect(dialog.open).toBe(false)
          expect(byTestId('page-button')).toHaveFocus()
          await say('Closed')

          expect(heard(['root-announcer', 'dialog-announcer'])).toEqual({
            'root-announcer': ['Closed'],
            'dialog-announcer': ['Saved'],
          })
        },
      )
    })

    describe('modal Dialog', () => {
      it('keeps a part at the root exposed and sends it the message while a modal Dialog is open', async () => {
        await render(<WithModalDialog />)
        await tick(1000)
        await focus('in-dialog')
        expect(byTestId('dialog')).toBeVisible()
        expect(byTestId('in-dialog')).toHaveFocus()

        await say('Saved')

        for (const element of [
          byTestId('root-announcer'),
          region('polite', 'root-announcer'),
          region('assertive', 'root-announcer'),
        ]) {
          expect(element.closest('[aria-hidden="true"], [inert]')).toBe(null)
        }
        expect(heard(['root-announcer'])).toEqual({ 'root-announcer': ['Saved'] })
      })
    })

    describe('unmount', () => {
      it('drops a message held for a part that unmounts before 200 ms', async () => {
        const { unmount } = await render(<Basic />)
        const polite = region('polite')
        const assertive = region('assertive')
        await say('Saved')
        await say('Failed', { politeness: 'assertive' })
        await tick(100)

        unmount()
        await tick(CLEAR_DELAY)

        expect(messages(polite)).toEqual([])
        expect(messages(assertive)).toEqual([])
        await render(<LiveAnnouncer data-testid="later" />)
        await tick(CLEAR_DELAY)
        expect(messages(region('polite', 'later'))).toEqual([])
        expect(messages(region('assertive', 'later'))).toEqual([])
      })

      it('leaves no pending timer when it unmounts within 7000 ms of a write', async () => {
        const baseline = vi.getTimerCount()
        const { unmount } = await render(<Basic />)
        await tick(MOUNT_DELAY)
        await say('Saved')
        await say('Failed', { politeness: 'assertive' })
        expect(vi.getTimerCount()).toBeGreaterThan(baseline)

        unmount()

        expect(vi.getTimerCount()).toBe(baseline)
        await tick(CLEAR_DELAY)
      })

      it('does not send the messages queued for the part that unmounts to another part', async () => {
        await render(<LiveAnnouncer data-testid="root-announcer" />)
        const section = await render(
          <section>
            <LiveAnnouncer data-testid="section-announcer" />
            <button type="button" data-testid="in-section">
              Save
            </button>
          </section>,
        )
        await tick(1000)
        await focus('in-section')
        expect(byTestId('in-section')).toHaveFocus()
        const detached = region('polite', 'section-announcer')

        await act(async () => {
          announce('Saved')
          section.unmount()
        })
        await tick(MOUNT_DELAY)

        expect(messages(detached)).toEqual([])
        expect(heard(['root-announcer'])).toEqual({ 'root-announcer': [] })
      })
    })

    describe('re-render', () => {
      it('keeps the text of a region when the part re-renders with a new className', async () => {
        const { setProps } = await render(<Basic />)
        await tick(MOUNT_DELAY)
        await say('Saved')
        const polite = region('polite')

        await setProps({ className: 'next' })

        expect(byTestId('announcer')).toHaveClass('next')
        expect(region('polite')).toBe(polite)
        expect(messages(region('polite'))).toEqual(['Saved'])
      })

      it('keeps the text of a region when the part re-renders with a new style', async () => {
        const { setProps } = await render(<Basic />)
        await tick(MOUNT_DELAY)
        await say('Failed', { politeness: 'assertive' })

        await setProps({ style: { color: 'red' } })

        expect(byTestId('announcer').style.color).toBe('red')
        expect(messages(region('assertive'))).toEqual(['Failed'])
      })
    })
  })

  describe('server rendering', () => {
    it('writes the container with the nine hidden declarations and the two empty regions', async () => {
      const { container } = await renderToString(<Basic />)
      const server = container.querySelector('[data-testid="announcer"]') as HTMLElement
      const [polite, assertive] = Array.from(server.children)

      expect(server.tagName).toBe('DIV')
      expect(server.style.cssText).toBe(HIDDEN_TEXT)
      expect(server.children).toHaveLength(2)
      expect(polite.getAttribute('role')).toBe('status')
      expect(polite.getAttribute('aria-live')).toBe('polite')
      expect(polite.getAttribute('aria-atomic')).toBe('true')
      expect(assertive.getAttribute('role')).toBe('alert')
      expect(assertive.getAttribute('aria-live')).toBe('assertive')
      expect(assertive.getAttribute('aria-atomic')).toBe('true')
      expect(polite).toBeEmptyDOMElement()
      expect(assertive).toBeEmptyDOMElement()
    })

    it('renders on the client the markup the server wrote', async () => {
      const server = await renderToString(<Basic />)
      const serverMarkup = snapshot(
        server.container.querySelector('[data-testid="announcer"]') as HTMLElement,
      )
      server.container.remove()

      await render(<Basic />)

      expect(snapshot(byTestId('announcer'))).toEqual(serverMarkup)
    })

    it('hydrates without a warning or an error and keeps the attributes', async () => {
      const { container, hydrate } = await renderToString(<Basic />)
      const before = snapshot(container.querySelector('[data-testid="announcer"]') as HTMLElement)

      await expect(async () => {
        await expect(async () => {
          await hydrate()
        }).not.toErrorDev()
      }).not.toWarnDev()

      expect(snapshot(byTestId('announcer'))).toEqual(before)
      expect(byTestId('announcer').style.cssText).toBe(HIDDEN_TEXT)
    })

    it('announces through the part it hydrated', async () => {
      const { hydrate } = await renderToString(<Basic />)
      await hydrate()
      await realWait(MOUNT_DELAY + 50)

      await say('Saved')

      expect(messages(region('polite'))).toEqual(['Saved'])
    })
  })
})
