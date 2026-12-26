import { composingKey } from '../neutral/composingKey'
import * as React from 'react'
import { describe, expect, it, vi } from 'vitest'
import { createRenderer, isJSDOM } from '#test-utils'
import { act, fireEvent, screen } from '@mui/internal-test-utils'
import { cssVariable, reasons, tick, useWarningClock, values } from '../neutral/timing'
import {
  CENTER,
  Contacts,
  GROUPS,
  OTHER_GROUPS,
  Virtual,
  activeLetters,
  bubble,
  byTestId,
  contact,
  down,
  escape,
  focus,
  item,
  list,
  middle,
  mouseDown,
  move,
  pointer,
  ported,
  root,
  scrollTo,
  scroller,
  section,
  settle,
  tabStops,
  tap,
  up,
  useLayout,
} from './fixtures'

/**
 * The behavior tests of AlphabetIndex. Upstream has no alphabet index, so this file is the spec: it
 * is written once in the neutral form and runs on every adapter and on the React mirror.
 *
 * jsdom has no layout, so there the fixtures give the boxes a browser would; a `Virtualizer` needs a
 * real layout and runs in a browser.
 */

describe.skipIf(!ported)('<AlphabetIndex />', () => {
  const { render, renderToString } = createRenderer()
  useLayout()

  const renderContacts = async (element: React.ReactElement = <Contacts />) => {
    const result = await render(element)
    await settle()
    return result
  }

  describe('markup', () => {
    it('renders divs, and buttons that do not submit', async () => {
      await renderContacts()

      for (const element of [root(), section('A'), list()]) expect(element.tagName).toBe('DIV')
      expect(item('A').tagName).toBe('BUTTON')
      expect(item('A')).toHaveAttribute('type', 'button')
    })

    it('makes the List a named vertical toolbar of the letters', async () => {
      await renderContacts()

      expect(screen.getByRole('toolbar', { name: 'Alphabetical index' })).toBe(list())
      expect(list()).toHaveAttribute('aria-orientation', 'vertical')
      expect(screen.getByRole('button', { name: 'C' })).toBe(item('C'))
    })

    it('keeps an empty letter in the tree, unavailable and not `disabled`', async () => {
      await renderContacts()

      expect(item('B')).toHaveAttribute('aria-disabled', 'true')
      expect(item('B')).toHaveAttribute('data-disabled')
      expect(item('B')).not.toHaveAttribute('disabled')
      expect(item('A')).not.toHaveAttribute('aria-disabled')
      expect(item('A')).not.toHaveAttribute('data-disabled')
    })

    it.each([
      {
        name: 'labels',
        props: { rootProps: { labels: { list: 'Contacts' } } },
        expected: 'Contacts',
      },
      { name: 'aria-label', props: { listProps: { 'aria-label': 'Own' } }, expected: 'Own' },
      {
        name: 'aria-labelledby',
        props: {
          listProps: { 'aria-labelledby': 'title' },
          children: <h1 id="title">Titled</h1>,
        },
        expected: 'Titled',
      },
    ])('takes its name from $name', async ({ props, expected }) => {
      await renderContacts(<Contacts {...props} />)

      expect(screen.getByRole('toolbar', { name: expected })).toBe(list())
    })

    it('hands each part its state', async () => {
      const state = (name: string) => vi.fn((_: any) => name)
      const rootClass = state('root')
      const sectionClass = vi.fn((value: { active: boolean }) => `active-${value.active}`)
      const itemClass = vi.fn(
        (value: { active: boolean; disabled: boolean }) =>
          `active-${value.active} disabled-${value.disabled}`,
      )
      await renderContacts(
        <Contacts
          rootProps={{ className: rootClass }}
          sectionProps={{ className: sectionClass }}
          itemProps={{ className: itemClass }}
        />,
      )

      expect(rootClass.mock.lastCall?.[0]).toMatchObject({ value: 'A', scrubbing: false })
      expect(section('A')).toHaveClass('active-true')
      expect(section('C')).toHaveClass('active-false')
      expect(item('A')).toHaveClass('active-true', 'disabled-false')
      expect(item('B')).toHaveClass('active-false', 'disabled-true')
    })
  })

  describe('the active section', () => {
    it('follows the scroll and marks the Item and the Section', async () => {
      const onValueChange = vi.fn()
      await renderContacts(<Contacts rootProps={{ onValueChange }} />)
      expect(values(onValueChange)).toEqual(['A'])
      expect(reasons(onValueChange)).toEqual(['scroll'])

      await scrollTo(400)

      expect(values(onValueChange)).toEqual(['A', 'C'])
      expect(reasons(onValueChange)).toEqual(['scroll', 'scroll'])
      expect(activeLetters()).toEqual(['C'])
      expect(item('C')).toHaveAttribute('data-active')
      expect(item('A')).not.toHaveAttribute('data-active')
      expect(section('C')).toHaveAttribute('data-active')
      expect(section('A')).not.toHaveAttribute('data-active')
    })

    it('keeps a controlled value until it changes, and never scrolls for it', async () => {
      const onValueChange = vi.fn()
      const { setProps } = await renderContacts(
        <Contacts rootProps={{ value: 'A', onValueChange }} />,
      )
      await scrollTo(400)
      expect(values(onValueChange)).toEqual(['C'])
      expect(activeLetters()).toEqual(['A'])

      await setProps({ rootProps: { value: 'D', onValueChange } })
      await settle()

      expect(activeLetters()).toEqual(['D'])
      expect(scroller().scrollTop).toBe(400)
    })

    it('keeps the value when the change is canceled', async () => {
      await renderContacts(
        <Contacts
          rootProps={{
            defaultValue: 'A',
            onValueChange: (_: string, details: { cancel(): void }) => details.cancel(),
          }}
        />,
      )

      await tap('C')

      expect(scroller().scrollTop).toBe(400)
      expect(activeLetters()).toEqual(['A'])
    })

    it('reads a Section that is added, and forgets one that is removed', async () => {
      const letters = ['A', 'C']
      const { setProps } = await renderContacts(<Contacts letters={letters} sections={['A']} />)
      expect(activeLetters(letters)).toEqual(['A'])

      await setProps({ sections: ['A', 'C'] })
      await settle()
      await scrollTo(400)
      expect(activeLetters(letters)).toEqual(['C'])

      await setProps({ sections: ['A'] })
      await settle()
      expect(activeLetters(letters)).toEqual(['A'])
    })
  })

  describe('the tab stop', () => {
    it('is one Item: the active letter until an Item had the focus', async () => {
      await renderContacts()
      expect(tabStops()).toEqual(['A'])

      await scrollTo(400)
      expect(tabStops()).toEqual(['C'])

      await focus(item('D'))
      await scrollTo(0)
      expect(activeLetters()).toEqual(['A'])
      expect(tabStops()).toEqual(['D'])
    })

    it('is left with one Tab', async () => {
      const { user } = await renderContacts(
        <div>
          <Contacts />
          <button type="button">after</button>
        </div>,
      )
      await focus(item('A'))

      await user.tab()

      expect(screen.getByRole('button', { name: 'after' })).toHaveFocus()
    })
  })

  describe('keys', () => {
    it('moves over the enabled letters without wrapping or scrolling', async () => {
      const { user } = await renderContacts()
      await focus(item('A'))

      await user.keyboard('{ArrowDown}')
      expect(item('C')).toHaveFocus()
      await user.keyboard('{End}')
      expect(item('F')).toHaveFocus()
      await user.keyboard('{ArrowDown}')
      expect(item('F')).toHaveFocus()
      await user.keyboard('{ArrowUp}')
      expect(item('D')).toHaveFocus()
      await user.keyboard('{Home}')
      expect(item('A')).toHaveFocus()
      await user.keyboard('{ArrowUp}')
      expect(item('A')).toHaveFocus()
      expect(scroller().scrollTop).toBe(0)
    })

    it('moves to a typed letter of another script', async () => {
      const letters = ['А', 'Б', 'Ж']
      const { user } = await renderContacts(<Contacts letters={letters} sections={letters} />)
      await focus(item('А'))

      await user.keyboard('ж')

      expect(item('Ж')).toHaveFocus()
    })

    it('moves to each letter typed quickly after another', async () => {
      const { user } = await renderContacts()
      await focus(item('A'))

      await user.keyboard('cd')

      expect(item('D')).toHaveFocus()
    })

    it.each([
      { name: 'Enter', keys: '{Enter}' },
      { name: 'Space', keys: ' ' },
    ])('jumps with $name and moves focus to the Section', async ({ keys }) => {
      const onValueChange = vi.fn()
      const { user } = await renderContacts(<Contacts rootProps={{ onValueChange }} />)
      await focus(item('D'))

      await user.keyboard(keys)

      expect(scroller().scrollTop).toBe(800)
      expect(onValueChange.mock.lastCall?.[0]).toBe('D')
      expect(onValueChange.mock.lastCall?.[1].reason).toBe('keyboard')
      expect(section('D')).toHaveFocus()
      expect(section('D')).toHaveAttribute('tabindex', '-1')
      await user.tab()
      expect(contact('D')).toHaveFocus()
      expect(section('D')).not.toHaveAttribute('tabindex')
    })

    it('does nothing on an empty letter', async () => {
      const { user } = await renderContacts(<Contacts disabled={['C']} />)
      await focus(item('C'))

      await user.keyboard('{Enter}')

      expect(scroller().scrollTop).toBe(0)
      expect(item('C')).toHaveFocus()
      await user.keyboard('{ArrowDown}')
      expect(item('D')).toHaveFocus()
    })
  })

  describe('a press', () => {
    it('jumps when the pointer is released, and moves no focus', async () => {
      const onValueChange = vi.fn()
      await renderContacts(<Contacts rootProps={{ onValueChange }} />)

      await down('C')
      expect(scroller().scrollTop).toBe(0)
      expect((await mouseDown('C')).defaultPrevented).toBe(true)
      await up(middle('C'))

      expect(scroller().scrollTop).toBe(400)
      expect(onValueChange.mock.lastCall?.[1].reason).toBe('item-press')
      expect(section('C')).not.toHaveFocus()
    })

    it('does nothing more for the click after the release', async () => {
      await renderContacts()

      await down('C')
      await up(middle('C'))
      await scrollTo(10)
      await act(async () => {
        fireEvent.click(item('C'), { detail: 1 })
      })

      expect(scroller().scrollTop).toBe(10)
    })

    it('does nothing for the click of a press that Escape ended', async () => {
      await renderContacts()

      await down('C')
      await escape()
      await up(middle('C'))
      await act(async () => {
        fireEvent.click(item('C'), { detail: 1 })
      })
      expect(scroller().scrollTop).toBe(0)

      await tap('C')
      expect(scroller().scrollTop).toBe(400)
    })

    it('does nothing for the press of a second pointer', async () => {
      await renderContacts()
      const second = { pointerId: 2, pointerType: 'touch' }

      await down('C')
      await down('D', second)
      await up(middle('D'), second)
      await act(async () => {
        fireEvent.click(item('D'), { detail: 1 })
      })
      expect(scroller().scrollTop).toBe(0)

      await up(middle('C'))
      expect(scroller().scrollTop).toBe(400)
    })

    it('moves focus for a click that had no pointer, as assistive technology sends', async () => {
      await renderContacts()

      await act(async () => {
        item('C').click()
      })

      expect(scroller().scrollTop).toBe(400)
      expect(section('C')).toHaveFocus()
    })

    it.each([
      { pressed: 'B', reached: 'C' },
      { pressed: 'G', reached: 'F' },
    ])('goes from the empty $pressed to $reached', async ({ pressed, reached }) => {
      await renderContacts()
      await scrollTo(800)

      await tap(pressed)

      expect((await mouseDown(pressed)).defaultPrevented).toBe(true)
      expect(activeLetters()).toEqual([reached])
    })

    it('ignores a second button', async () => {
      await renderContacts()

      await down('C', { button: 2 })

      expect(root()).not.toHaveAttribute('data-scrubbing')
    })
  })

  describe('a scrub', () => {
    it('jumps live at each letter reached and moves no focus', async () => {
      const onValueChange = vi.fn()
      await renderContacts(<Contacts rootProps={{ onValueChange }} />)

      await down('A')
      await move(middle('C'))
      expect(scroller().scrollTop).toBe(400)
      expect(root()).toHaveAttribute('data-scrubbing')
      expect(list()).toHaveAttribute('data-scrubbing')
      expect(onValueChange.mock.lastCall?.[1].reason).toBe('scrub')
      await move(5000)
      expect(scroller().scrollTop).toBe(1200)
      await move(-5000)
      expect(scroller().scrollTop).toBe(0)
      const count = onValueChange.mock.calls.length
      await up(-5000)

      expect(onValueChange).toHaveBeenCalledTimes(count)
      expect(root()).not.toHaveAttribute('data-scrubbing')
      expect(list()).not.toHaveAttribute('data-scrubbing')
      expect(document.body).toHaveFocus()
    })

    it.each([
      { name: 'Escape', end: () => escape() },
      { name: 'pointercancel', end: () => pointer('pointercancel', document, 0) },
    ])('goes back to where it started on $name', async ({ end }) => {
      await renderContacts()
      await scrollTo(450)
      await down('C')
      await move(middle('F'))
      expect(scroller().scrollTop).toBe(1200)

      await end()

      expect(scroller().scrollTop).toBe(450)
      expect(list()).not.toHaveAttribute('data-scrubbing')
      await move(middle('A'))
      expect(scroller().scrollTop).toBe(450)
    })

    it('leaves Escape alone without a press and while composing', async () => {
      await renderContacts()
      expect((await escape()).defaultPrevented).toBe(false)
      await down('A')
      await move(middle('C'))

      expect(composingKey(list(), 'Escape')).toBe(true)
      expect((await escape({ isComposing: true })).defaultPrevented).toBe(false)

      expect(scroller().scrollTop).toBe(400)
      expect(list()).toHaveAttribute('data-scrubbing')
    })
  })

  describe('<AlphabetIndex.Bubble />', () => {
    it('is there only while a pointer is down, hidden from assistive technology', async () => {
      await renderContacts()
      expect(bubble()).toBe(null)

      await down('C')

      expect(bubble()).toHaveAttribute('aria-hidden', 'true')
      expect(bubble()).toHaveAttribute('data-open')
      expect(bubble()).toHaveTextContent('C')
      expect(cssVariable(bubble()!, CENTER)).toBe('50px')

      await up(middle('C'))
      await settle()
      expect(bubble()).toBe(null)
    })

    it('shows the letter arrived at', async () => {
      await renderContacts()

      await down('A')
      await move(middle('E'))

      expect(bubble()).toHaveTextContent('F')
      expect(cssVariable(bubble()!, CENTER)).toBe('110px')
    })

    it('shows its children in place of the letter', async () => {
      await renderContacts(<Contacts bubbleProps={{ children: 'here' }} />)

      await down('C')

      expect(bubble()).toHaveTextContent(/^here$/)
    })
  })

  describe('prop: actionsRef', () => {
    it('scrolls to a Section without moving focus', async () => {
      const actionsRef = { current: null as null | { scrollToSection(value: string): void } }
      const onValueChange = vi.fn()
      await renderContacts(<Contacts rootProps={{ actionsRef, onValueChange }} />)

      await act(async () => {
        actionsRef.current!.scrollToSection('D')
      })

      expect(scroller().scrollTop).toBe(800)
      expect(onValueChange.mock.lastCall?.[1].reason).toBe('imperative-action')
      expect(document.body).toHaveFocus()
    })
  })

  describe('server rendering', () => {
    it('renders the letters, the default value and no Bubble', async () => {
      const { container } = await renderToString(<Contacts rootProps={{ defaultValue: 'C' }} />)

      const current = container.querySelectorAll('[aria-current="true"]')
      expect(current).toHaveLength(1)
      expect(current[0]).toHaveTextContent('C')
      expect(current[0]).toHaveAttribute('tabindex', '0')
      expect(container.querySelectorAll('[tabindex="0"]')).toHaveLength(1)
      expect(container.querySelectorAll('[aria-disabled="true"]')).toHaveLength(3)
      expect(container.querySelector('[data-testid="bubble"]')).toBe(null)
    })

    it('gives the tab stop to the first enabled letter without a value', async () => {
      const { container } = await renderToString(<Contacts disabled={['A', 'B']} />)

      expect(container.querySelector('[tabindex="0"]')).toHaveTextContent('C')
      expect(container.querySelector('[aria-current]')).toBe(null)
    })

    it('hydrates without a warning or an error', async () => {
      const errors = vi.spyOn(console, 'error')
      const warnings = vi.spyOn(console, 'warn')
      const { hydrate } = await renderToString(<Contacts rootProps={{ defaultValue: 'C' }} />)

      await act(async () => {
        await hydrate()
      })
      await settle()

      expect(errors).not.toHaveBeenCalled()
      expect(warnings).not.toHaveBeenCalled()
    })
  })

  describe('development warnings', () => {
    useWarningClock()

    it('warns about an enabled letter with no Section', async () => {
      await expect(async () => {
        await render(<Contacts disabled={[]} letters={['A', 'B']} sections={['A']} />)
        await tick(1100)
      }).toWarnDev('no Section has that value')
    })

    it('does not warn when every enabled letter has a Section', async () => {
      await expect(async () => {
        await render(<Contacts />)
        await tick(1100)
      }).not.toWarnDev()
    })
  })

  describe.skipIf(isJSDOM)('with a grouped Virtualizer', () => {
    const letters = GROUPS.map((group) => group.letter)
    const virtualizer = () => byTestId('virtualizer')
    const distance = (letter: string) =>
      byTestId(`header-${letter}`).getBoundingClientRect().top -
      virtualizer().getBoundingClientRect().top
    const header = (letter: string) => screen.queryByTestId(`header-${letter}`)

    it('jumps to a group that was never mounted, its header at the start', async () => {
      await renderContacts(<Virtual />)
      expect(header('H')).toBe(null)

      await tap('H')
      await settle()

      expect(distance('H')).toBeCloseTo(0, 0)
      expect(activeLetters(letters)).toEqual(['H'])
    })

    it('moves focus to the group by key', async () => {
      const { user } = await renderContacts(<Virtual />)
      await focus(item('E'))

      await user.keyboard('{Enter}')
      await settle()

      expect(document.activeElement).toContainElement(byTestId('header-E'))
      expect(document.activeElement).toHaveAttribute('role', 'group')
    })

    it('keeps focus on the group once it is scrolled away', async () => {
      const { user } = await renderContacts(<Virtual />)
      await focus(item('C'))
      await user.keyboard('{Enter}')
      await settle()
      const group = document.activeElement
      expect(group).toContainElement(byTestId('header-C'))

      await scrollTo(6400, virtualizer())

      expect(byTestId('header-K')).toBeVisible()
      expect(group).toHaveFocus()
    })

    it('jumps to groups that take the place of others of the same sizes', async () => {
      const { setProps } = await renderContacts(<Virtual />)

      await setProps({ groups: OTHER_GROUPS })
      await settle()
      expect(activeLetters(OTHER_GROUPS.map((each) => each.letter))).toEqual(['M'])
      await tap('T')
      await settle()

      expect(distance('T')).toBeCloseTo(0, 0)
    })

    it('reaches every letter in a scrub and follows the scroll afterwards', async () => {
      await renderContacts(<Virtual />)

      await down('A')
      for (const letter of letters.slice(1)) {
        await move(middle(letter))
        await settle()
        expect(activeLetters(letters)).toEqual([letter])
      }
      await up(middle('L'))
      await scrollTo(0, virtualizer())

      expect(activeLetters(letters)).toEqual(['A'])
    })
  })
})
