import { composingKey } from '../neutral/composingKey'
import * as React from 'react'
import { describe, expect, it, vi } from 'vitest'
import { Cascader } from '@base-ui/react/cascader'
import { Field } from '@base-ui/react/field'
import { Form } from '@base-ui/react/form'
import { createRenderer, isJSDOM } from '#test-utils'
import { act, fireEvent, screen, waitFor } from '@mui/internal-test-utils'
import { cancelledReset } from '../neutral/formReset'
import {
  CHILDREN,
  DATA,
  Inline,
  LETTERS_DATA,
  LazyLocation,
  Location,
  RtlLocation,
  Windowed,
  activeDescendant,
  announced,
  button,
  column,
  deferred,
  entries,
  focus,
  highlighted,
  indicator,
  input,
  item,
  itemIcon,
  itemsOf,
  openPopup,
  queryColumn,
  queryIndicator,
  queryItem,
  queryItemIcon,
  queryTree,
  renderColumns,
  settle,
  shownColumns,
  sorted,
  status,
  tree,
  trigger,
  valueText,
  wait,
  withAttribute,
} from './fixtures'

/**
 * The behavior tests of Cascader. Upstream has no cascader, so this file is the spec (decision 52,
 * `docs/design/log/cascader.md`: the 53 decisions, the API and the neutral suite plan, on top of
 * `cascader-research.md`): it is written once in the neutral form and runs on every adapter and
 * on the React mirror.
 *
 * The default Cascader picks a city from three levels (Asia, Europe, Antarctica; see
 * `fixtures.tsx`), labelled "Location" by a `Cascader.Label`, between a Before and an After
 * button. Parts are found by `data-testid`, so a broken accessible name fails its own test only.
 * Tests that need layout (the safe polygon, the popup's position, the strip's scroll) run in a
 * browser only.
 */

const values = (spy: { mock: { calls: any[][] } }) => spy.mock.calls.map((call) => call[0])
const details = (spy: { mock: { calls: any[][] } }, index = -1) => spy.mock.calls.at(index)![1]
const reasons = (spy: { mock: { calls: any[][] } }) => spy.mock.calls.map((call) => call[1].reason)

/** Opens with a press and waits for focus on `expected`, the initial highlight. */
async function openOn(user: any, expected = 'asia') {
  const element = await openPopup(user)
  await waitFor(() => {
    expect(item(expected)).toHaveFocus()
  })
  return element
}

/** Opens with a press and waits for focus in the Input. */
async function openWithInput(user: any) {
  const element = await openPopup(user)
  await waitFor(() => {
    expect(input()).toHaveFocus()
  })
  return element
}

/** Items of a fixed size, for the layout tests. */
const sized = (width: number) =>
  Object.fromEntries(
    ['asia', 'europe', 'antarctica', 'japan', 'korea', 'tokyo', 'osaka', 'kyoto'].map((value) => [
      value,
      { style: { height: 32, width, boxSizing: 'border-box' } },
    ]),
  )

const upperCase = (value: string) => value.toUpperCase()

async function closed() {
  await waitFor(() => {
    expect(trigger()).toHaveAttribute('aria-expanded', 'false')
  })
}

describe('<Cascader />', () => {
  const { render, renderToString } = createRenderer()

  describe('roles and names', () => {
    it('the Trigger is a combobox button named by the label with aria-haspopup="tree", and aria-controls names the tree only while open', async () => {
      const { user } = await render(<Location />)

      expect(trigger().tagName).toBe('BUTTON')
      expect(trigger()).toHaveAttribute('role', 'combobox')
      expect(trigger()).toHaveAttribute('aria-haspopup', 'tree')
      expect(trigger()).toHaveAttribute('aria-expanded', 'false')
      expect(trigger()).not.toHaveAttribute('aria-controls')
      expect(trigger().getAttribute('aria-labelledby')?.split(' ')).toContain(
        screen.getByTestId('label').id,
      )
      expect(screen.getByTestId('label').tagName).toBe('DIV')

      const element = await openOn(user)
      expect(trigger()).toHaveAttribute('aria-expanded', 'true')
      expect(element.id).not.toBe('')
      expect(trigger().getAttribute('aria-controls')).toBe(element.id)

      await user.keyboard('{Escape}')
      await waitFor(() => {
        expect(queryTree()).toBe(null)
      })
      expect(trigger()).not.toHaveAttribute('aria-controls')
    })

    it('the Trigger is named by a Field.Label', async () => {
      await render(<Location options={{ label: 'field' }} />)

      expect(trigger().getAttribute('aria-labelledby')?.split(' ')).toContain(
        screen.getByTestId('label').id,
      )
    })

    it("the Trigger's value text is the path of the value, joined by ' / '", async () => {
      await render(<Location rootProps={{ defaultValue: 'tokyo' }} />)

      expect(queryTree()).toBe(null)
      expect(valueText()).toBe('Asia / Japan / Tokyo')
      expect(screen.getByTestId('value')).not.toHaveAttribute('data-placeholder')
    })

    it('shows the placeholder and sets data-placeholder while the value is empty', async () => {
      await render(<Location />)

      expect(valueText()).toBe('Choose a city')
      expect(screen.getByTestId('value')).toHaveAttribute('data-placeholder')
      expect(trigger()).toHaveAttribute('data-placeholder')
    })

    it('joins the path with the separator prop', async () => {
      await render(<Location rootProps={{ defaultValue: 'tokyo', separator: ' › ' }} />)

      expect(valueText()).toBe('Asia › Japan › Tokyo')
    })

    it('joins the paths of several values with ", " in multiple', async () => {
      await render(<Location rootProps={{ multiple: true, defaultValue: ['tokyo', 'paris'] }} />)

      expect(valueText()).toBe('Asia / Japan / Tokyo, Europe / France / Paris')
    })

    it('shows itemToStringLabel of a value that is not in the data', async () => {
      await render(<Location rootProps={{ defaultValue: 'atlantis' }} />)

      expect(valueText()).toBe('Atlantis')
    })

    it("passes the value and its paths, root first, to the Value's children function", async () => {
      const children = vi.fn((value: unknown, paths: unknown[][]) =>
        paths.map((path) => path.length).join('+'),
      )
      await render(
        <Location
          rootProps={{ multiple: true, defaultValue: ['tokyo', 'france'] }}
          options={{ valueProps: { children } }}
        />,
      )

      expect(children).toHaveBeenCalled()
      expect(children.mock.calls.at(-1)).toEqual([
        ['tokyo', 'france'],
        [
          ['asia', 'japan', 'tokyo'],
          ['europe', 'france'],
        ],
      ])
      expect(valueText()).toBe('3+2')
    })

    it('the popup holds one tree whose items are treeitems with aria-level, aria-posinset and aria-setsize', async () => {
      await render(<Location rootProps={{ defaultOpen: true, defaultValue: 'kyoto' }} />)

      const element = await screen.findByRole('tree')
      expect(screen.getAllByRole('tree')).toHaveLength(1)
      expect(screen.getByTestId('popup').contains(element)).toBe(true)
      expect(element).toBe(screen.getByTestId('columns'))
      const expected: Record<string, [string, string, string]> = {
        asia: ['1', '1', '3'],
        europe: ['1', '2', '3'],
        antarctica: ['1', '3', '3'],
        japan: ['2', '1', '2'],
        korea: ['2', '2', '2'],
        tokyo: ['3', '1', '3'],
        osaka: ['3', '2', '3'],
        kyoto: ['3', '3', '3'],
      }
      for (const [value, [level, position, size]] of Object.entries(expected)) {
        expect(item(value)).toHaveAttribute('role', 'treeitem')
        expect(item(value)).toHaveAttribute('aria-level', level)
        expect(item(value)).toHaveAttribute('aria-posinset', position)
        expect(item(value)).toHaveAttribute('aria-setsize', size)
        expect(item(value)).toHaveAttribute('data-level', level)
      }
      expect(screen.getAllByRole('treeitem')).toHaveLength(8)
    })

    it('the first column has role="none" and each deeper column role="group" with an id and no name', async () => {
      await render(<Location rootProps={{ defaultOpen: true, defaultValue: 'kyoto' }} />)

      await screen.findByRole('tree')
      expect(column('root')).toHaveAttribute('role', 'none')
      expect(column('root')).toHaveAttribute('data-level', '1')
      for (const [parent, level] of [
        ['asia', '2'],
        ['japan', '3'],
      ]) {
        expect(column(parent)).toHaveAttribute('role', 'group')
        expect(column(parent).id).not.toBe('')
        expect(column(parent)).toHaveAttribute('data-level', level)
        expect(column(parent)).not.toHaveAttribute('aria-label')
        expect(column(parent)).not.toHaveAttribute('aria-labelledby')
      }
    })

    it('renders Icon, ItemIcon and ItemIndicator hidden from assistive technology, and ItemIcon for parents only', async () => {
      await render(
        <Location
          rootProps={{ defaultOpen: true, defaultValue: 'tokyo' }}
          options={{ keepIndicators: true }}
        />,
      )

      await screen.findByRole('tree')
      expect(screen.getByTestId('icon')).toHaveAttribute('aria-hidden', 'true')
      expect(itemIcon('asia')).toHaveAttribute('aria-hidden', 'true')
      expect(itemIcon('japan')).toHaveAttribute('aria-hidden', 'true')
      expect(queryItemIcon('antarctica')).toBe(null)
      expect(queryItemIcon('tokyo')).toBe(null)
      expect(indicator('tokyo')).toHaveAttribute('aria-hidden', 'true')
      expect(indicator('osaka')).toHaveAttribute('aria-hidden', 'true')
    })

    it('renders ItemIndicator only while its item is selected, unless keepMounted', async () => {
      await render(<Location rootProps={{ defaultOpen: true, defaultValue: 'tokyo' }} />)

      await screen.findByRole('tree')
      expect(indicator('tokyo')).toHaveAttribute('data-selected')
      expect(queryIndicator('osaka')).toBe(null)
      expect(queryIndicator('japan')).toBe(null)
    })

    it('a selectable item has aria-selected and data-selectable; a parent that cannot be chosen has neither, and nothing has aria-checked', async () => {
      await render(<Location rootProps={{ defaultOpen: true, defaultValue: 'tokyo' }} />)

      await screen.findByRole('tree')
      expect(item('tokyo')).toHaveAttribute('aria-selected', 'true')
      expect(item('tokyo')).toHaveAttribute('data-selected')
      expect(item('tokyo')).toHaveAttribute('data-selectable')
      expect(item('osaka')).toHaveAttribute('aria-selected', 'false')
      expect(item('antarctica')).toHaveAttribute('aria-selected', 'false')
      for (const parent of ['asia', 'europe', 'japan', 'korea']) {
        expect(item(parent)).not.toHaveAttribute('aria-selected')
        expect(item(parent)).not.toHaveAttribute('data-selectable')
      }
      expect(
        screen.queryAllByRole('treeitem').filter((e) => e.hasAttribute('aria-checked')),
      ).toEqual([])
    })

    it.each([
      { name: 'single', multiple: false, expected: null },
      { name: 'multiple', multiple: true, expected: 'true' },
    ])(
      'sets aria-multiselectable on the tree with multiple only ($name)',
      async ({ multiple, expected }) => {
        await render(<Location rootProps={{ defaultOpen: true, multiple }} />)

        const element = await screen.findByRole('tree')
        if (expected === null) {
          expect(element.getAttribute('aria-multiselectable')).not.toBe('true')
        } else {
          expect(element).toHaveAttribute('aria-multiselectable', expected)
        }
      },
    )

    it('a disabled item has aria-disabled and data-disabled', async () => {
      await render(
        <Location
          rootProps={{
            defaultOpen: true,
            defaultValue: 'tokyo',
            isItemDisabled: (value: string) => value === 'osaka',
          }}
        />,
      )

      await screen.findByRole('tree')
      expect(item('osaka')).toHaveAttribute('aria-disabled', 'true')
      expect(item('osaka')).toHaveAttribute('data-disabled')
      expect(item('tokyo')).not.toHaveAttribute('aria-disabled')
    })

    it('renders Clear as a button named "Clear", outside the Trigger, only while there is a value', async () => {
      const first = await render(<Location options={{ clear: true }} />)
      expect(screen.queryByTestId('clear')).toBe(null)
      first.unmount()

      await render(<Location rootProps={{ defaultValue: 'tokyo' }} options={{ clear: true }} />)
      const clear = screen.getByTestId('clear')
      expect(clear.tagName).toBe('BUTTON')
      expect(clear).toHaveAttribute('type', 'button')
      expect(clear).toHaveAttribute('aria-label', 'Clear')
      expect(trigger().contains(clear)).toBe(false)
    })
  })

  describe('ownership', () => {
    it('each expanded item owns the next column through aria-owns, and no other element names that column', async () => {
      await render(<Location rootProps={{ defaultOpen: true, defaultValue: 'tokyo' }} />)

      await screen.findByRole('tree')
      for (const parent of ['asia', 'japan']) {
        const id = column(parent).id
        expect(item(parent)).toHaveAttribute('aria-expanded', 'true')
        expect(item(parent)).toHaveAttribute('data-expanded')
        expect(item(parent).getAttribute('aria-owns')).toBe(id)
        const naming = Array.from(document.querySelectorAll('*')).filter((element) =>
          ['aria-owns', 'aria-controls', 'aria-labelledby', 'aria-describedby'].some((name) =>
            element.getAttribute(name)?.split(' ').includes(id),
          ),
        )
        expect(naming).toEqual([item(parent)])
      }
      expect(
        screen
          .queryAllByRole('treeitem')
          .filter((element) => element.hasAttribute('aria-controls')),
      ).toEqual([])
    })

    it('a parent off the open path is aria-expanded="false" without aria-owns, and a leaf has neither', async () => {
      await render(<Location rootProps={{ defaultOpen: true, defaultValue: 'tokyo' }} />)

      await screen.findByRole('tree')
      for (const parent of ['europe', 'korea']) {
        expect(item(parent)).toHaveAttribute('aria-expanded', 'false')
        expect(item(parent)).not.toHaveAttribute('aria-owns')
        expect(item(parent)).not.toHaveAttribute('data-expanded')
      }
      for (const leaf of ['antarctica', 'tokyo', 'osaka']) {
        expect(item(leaf)).not.toHaveAttribute('aria-expanded')
        expect(item(leaf)).not.toHaveAttribute('aria-owns')
        expect(item(leaf)).toHaveAttribute('data-leaf')
      }
      expect(item('japan')).not.toHaveAttribute('data-leaf')
    })

    it('only the columns of the open path are in the DOM, and they follow the highlight', async () => {
      const { user } = await render(<Location />)

      await openOn(user)
      expect(shownColumns()).toEqual(['column-root', 'column-asia'])
      expect(itemsOf(column('asia'))).toEqual(['japan', 'korea'])
      expect(queryItem('tokyo')).toBe(null)

      await user.keyboard('{ArrowDown}')
      expect(item('europe')).toHaveFocus()
      expect(shownColumns()).toEqual(['column-root', 'column-europe'])
      expect(item('asia')).toHaveAttribute('aria-expanded', 'false')
      expect(queryItem('japan')).toBe(null)

      await user.keyboard('{ArrowRight}')
      expect(item('france')).toHaveFocus()
      expect(shownColumns()).toEqual(['column-root', 'column-europe', 'column-france'])

      await user.keyboard('{ArrowDown}')
      expect(item('germany')).toHaveFocus()
      expect(shownColumns()).toEqual(['column-root', 'column-europe', 'column-germany'])
      expect(itemsOf(column('germany'))).toEqual(['berlin'])

      await user.keyboard('{End}')
      expect(item('germany')).toHaveFocus()
      await user.keyboard('{ArrowDown}')
      expect(item('germany')).toHaveFocus()
      expect(shownColumns()).toEqual(['column-root', 'column-europe', 'column-germany'])

      await user.keyboard('{ArrowLeft}')
      expect(item('europe')).toHaveFocus()
      expect(shownColumns()).toEqual(['column-root', 'column-europe'])
      expect(item('germany')).toHaveAttribute('aria-expanded', 'false')
    })
  })

  describe('order of updates', () => {
    it('when Down moves from one parent to the next, the new one is expanded with its column rendered at the moment it receives focus, and the old one collapses', async () => {
      const { user } = await render(<Location />)

      await openOn(user)
      await user.keyboard('{ArrowRight}')
      expect(item('japan')).toHaveFocus()
      expect(item('japan')).toHaveAttribute('aria-expanded', 'true')
      expect(item('korea')).toHaveAttribute('aria-expanded', 'false')

      const korea = item('korea')
      const seen: Array<{ expanded: string | null; owned: Array<string | null> | null }> = []
      korea.addEventListener('focus', () => {
        const owned = document.getElementById(korea.getAttribute('aria-owns') ?? '')
        seen.push({
          expanded: korea.getAttribute('aria-expanded'),
          owned: owned ? itemsOf(owned) : null,
        })
      })
      await user.keyboard('{ArrowDown}')
      expect(korea).toHaveFocus()
      expect(seen).toEqual([{ expanded: 'true', owned: ['seoul', 'busan'] }])
      expect(item('japan')).toHaveAttribute('aria-expanded', 'false')
      expect(item('japan')).not.toHaveAttribute('aria-owns')
      expect(queryColumn('japan')).toBe(null)
    })
  })

  describe('keys in a column', () => {
    it('the highlighted item has tabindex 0 and every other item -1', async () => {
      const { user } = await render(<Location />)

      await openOn(user)
      expect(item('asia')).toHaveAttribute('tabindex', '0')
      expect(item('asia')).toHaveAttribute('data-highlighted')
      for (const value of ['europe', 'antarctica', 'japan', 'korea']) {
        expect(item(value)).toHaveAttribute('tabindex', '-1')
        expect(item(value)).not.toHaveAttribute('data-highlighted')
      }
      await user.keyboard('{ArrowRight}')
      expect(item('japan')).toHaveAttribute('tabindex', '0')
      expect(item('asia')).toHaveAttribute('tabindex', '-1')
    })

    it('Down and Up move within the column, stop at its ends and change no value', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Location rootProps={{ onValueChange }} />)

      await openOn(user)
      await user.keyboard('{ArrowRight}')
      expect(item('japan')).toHaveFocus()
      await user.keyboard('{ArrowDown}')
      expect(item('korea')).toHaveFocus()
      await user.keyboard('{ArrowDown}')
      expect(item('korea')).toHaveFocus()
      await user.keyboard('{ArrowUp}')
      expect(item('japan')).toHaveFocus()
      await user.keyboard('{ArrowUp}')
      expect(item('japan')).toHaveFocus()
      expect(shownColumns()).toEqual(['column-root', 'column-asia', 'column-japan'])
      expect(onValueChange).not.toHaveBeenCalled()
    })

    it('with loopFocus, Up on the first item wraps to the last and Down on the last to the first', async () => {
      const { user } = await render(<Location rootProps={{ loopFocus: true }} />)

      await openOn(user)
      await user.keyboard('{ArrowRight}')
      expect(item('japan')).toHaveFocus()
      await user.keyboard('{ArrowUp}')
      expect(item('korea')).toHaveFocus()
      await user.keyboard('{ArrowDown}')
      expect(item('japan')).toHaveFocus()
    })

    it('Home and End move to the first and the last item of the column', async () => {
      const { user } = await render(<Location />)

      await openOn(user)
      await user.keyboard('{ArrowRight}{ArrowRight}')
      expect(item('tokyo')).toHaveFocus()
      await user.keyboard('{End}')
      expect(item('kyoto')).toHaveFocus()
      await user.keyboard('{Home}')
      expect(item('tokyo')).toHaveFocus()
      expect(shownColumns()).toEqual(['column-root', 'column-asia', 'column-japan'])
    })

    it('PageDown and PageUp move ten items in the column and clamp at its ends', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Location rootProps={{ ...LETTERS_DATA, onValueChange }} />)

      await openOn(user, 'letters')
      await user.keyboard('{ArrowRight}')
      expect(item('letter-1')).toHaveFocus()
      await user.keyboard('{PageDown}')
      expect(item('letter-11')).toHaveFocus()
      await user.keyboard('{PageDown}')
      expect(item('letter-21')).toHaveFocus()
      await user.keyboard('{PageDown}')
      expect(item('letter-25')).toHaveFocus()
      await user.keyboard('{PageUp}')
      expect(item('letter-15')).toHaveFocus()
      await user.keyboard('{PageUp}{PageUp}')
      expect(item('letter-1')).toHaveFocus()
      expect(onValueChange).not.toHaveBeenCalled()
    })

    it('typing "e" in the first column focuses Europe', async () => {
      const { user } = await render(<Location />)

      await openOn(user)
      await user.keyboard('e')
      expect(item('europe')).toHaveFocus()
      expect(shownColumns()).toEqual(['column-root', 'column-europe'])
    })

    it('typing "k" in the second column focuses Korea', async () => {
      const { user } = await render(<Location />)

      await openOn(user)
      await user.keyboard('{ArrowRight}')
      expect(item('japan')).toHaveFocus()
      await user.keyboard('k')
      expect(item('korea')).toHaveFocus()
    })

    it('typeahead never leaves the column: "e" in the second column does not reach Europe', async () => {
      const { user } = await render(<Location />)

      await openOn(user)
      await user.keyboard('{ArrowRight}')
      expect(item('japan')).toHaveFocus()
      await user.keyboard('e')
      expect(item('japan')).toHaveFocus()
      expect(shownColumns()).toEqual(['column-root', 'column-asia', 'column-japan'])
    })

    it('typeahead reads itemToStringLabel', async () => {
      const { user } = await render(
        <Location
          rootProps={{
            itemToStringLabel: (value: string) => (value === 'antarctica' ? 'Zealandia' : value),
          }}
        />,
      )

      await openOn(user)
      await user.keyboard('z')
      expect(item('antarctica')).toHaveFocus()
    })

    it.each([
      { name: 'Enter', key: '{Enter}' },
      { name: 'Space', key: ' ' },
    ])('a disabled item is reached by the keys and $name does not choose it', async ({ key }) => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Location
          rootProps={{ onValueChange, isItemDisabled: (value: string) => value === 'osaka' }}
        />,
      )

      await openOn(user)
      await user.keyboard('{ArrowRight}{ArrowRight}{ArrowDown}')
      expect(item('osaka')).toHaveFocus()
      await user.keyboard(key)
      await settle()
      expect(onValueChange).not.toHaveBeenCalled()
      expect(trigger()).toHaveAttribute('aria-expanded', 'true')
      expect(item('osaka')).toHaveFocus()
    })

    it('a disabled parent is reached, but its column does not open and Right does nothing', async () => {
      const { user } = await render(
        <Location rootProps={{ isItemDisabled: (value: string) => value === 'korea' }} />,
      )

      await openOn(user)
      await user.keyboard('{ArrowRight}{ArrowDown}')
      expect(item('korea')).toHaveFocus()
      expect(item('korea')).toHaveAttribute('aria-disabled', 'true')
      expect(item('korea')).toHaveAttribute('aria-expanded', 'false')
      expect(item('korea')).not.toHaveAttribute('aria-owns')
      expect(queryColumn('korea')).toBe(null)
      await user.keyboard('{ArrowRight}')
      expect(item('korea')).toHaveFocus()
      expect(queryItem('seoul')).toBe(null)
    })
  })

  describe('Right and Left', () => {
    it('Right on a parent focuses its first enabled child', async () => {
      const { user } = await render(
        <Location rootProps={{ isItemDisabled: (value: string) => value === 'tokyo' }} />,
      )

      await openOn(user)
      await user.keyboard('{ArrowRight}')
      expect(item('japan')).toHaveFocus()
      await user.keyboard('{ArrowRight}')
      expect(item('osaka')).toHaveFocus()
    })

    it('Right on a leaf does nothing', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Location rootProps={{ onValueChange }} />)

      await openOn(user)
      await user.keyboard('{End}')
      expect(item('antarctica')).toHaveFocus()
      await user.keyboard('{ArrowRight}')
      expect(item('antarctica')).toHaveFocus()

      await user.keyboard('{Home}{ArrowRight}{ArrowRight}')
      expect(item('tokyo')).toHaveFocus()
      await user.keyboard('{ArrowRight}')
      expect(item('tokyo')).toHaveFocus()
      expect(shownColumns()).toEqual(['column-root', 'column-asia', 'column-japan'])
      expect(onValueChange).not.toHaveBeenCalled()
      expect(trigger()).toHaveAttribute('aria-expanded', 'true')
    })

    it('Left focuses the parent item and the deeper columns close', async () => {
      const { user } = await render(<Location />)

      await openOn(user)
      await user.keyboard('{ArrowRight}{ArrowRight}')
      expect(item('tokyo')).toHaveFocus()
      await user.keyboard('{ArrowLeft}')
      expect(item('japan')).toHaveFocus()
      expect(shownColumns()).toEqual(['column-root', 'column-asia', 'column-japan'])
      await user.keyboard('{ArrowLeft}')
      expect(item('asia')).toHaveFocus()
      expect(shownColumns()).toEqual(['column-root', 'column-asia'])
      expect(item('japan')).toHaveAttribute('aria-expanded', 'false')
    })

    it('Left in the first column does nothing and the popup stays open', async () => {
      const onOpenChange = vi.fn()
      const { user } = await render(<Location rootProps={{ onOpenChange }} />)

      await openOn(user)
      expect(values(onOpenChange)).toEqual([true])
      await user.keyboard('{ArrowLeft}')
      await settle()
      expect(item('asia')).toHaveFocus()
      expect(trigger()).toHaveAttribute('aria-expanded', 'true')
      expect(values(onOpenChange)).toEqual([true])
      expect(shownColumns()).toEqual(['column-root', 'column-asia'])
    })

    it('in RTL, Left enters the children and Right goes back to the parent', async () => {
      const { user } = await render(<RtlLocation />)

      await openOn(user)
      await user.keyboard('{ArrowLeft}')
      expect(item('japan')).toHaveFocus()
      await user.keyboard('{ArrowLeft}')
      expect(item('tokyo')).toHaveFocus()
      await user.keyboard('{ArrowRight}')
      expect(item('japan')).toHaveFocus()
      await user.keyboard('{ArrowRight}')
      expect(item('asia')).toHaveFocus()
      await user.keyboard('{ArrowRight}')
      await settle()
      expect(item('asia')).toHaveFocus()
      expect(trigger()).toHaveAttribute('aria-expanded', 'true')
    })
  })

  describe('single choice', () => {
    it.each([
      { name: 'Enter', run: (user: any) => user.keyboard('{ArrowRight}{ArrowRight}{Enter}') },
      { name: 'Space', run: (user: any) => user.keyboard('{ArrowRight}{ArrowRight} ') },
      {
        name: 'a press',
        run: async (user: any) => {
          await user.click(item('japan'))
          await user.click(item('tokyo'))
        },
      },
    ])(
      '$name on a leaf selects it, closes, focuses the Trigger and shows the path',
      async ({ run }) => {
        const onValueChange = vi.fn()
        const onOpenChange = vi.fn()
        const { user } = await render(<Location rootProps={{ onValueChange, onOpenChange }} />)

        await openOn(user)
        expect(valueText()).toBe('Choose a city')
        await run(user)
        expect(values(onValueChange)).toEqual(['tokyo'])
        expect(details(onValueChange).reason).toBe('item-press')
        await closed()
        expect(onOpenChange.mock.calls.at(-1)![0]).toBe(false)
        expect(details(onOpenChange).reason).toBe('item-press')
        await waitFor(() => {
          expect(trigger()).toHaveFocus()
        })
        expect(valueText()).toBe('Asia / Japan / Tokyo')
      },
    )

    it.each([
      { name: 'Enter', key: '{Enter}' },
      { name: 'Space', key: ' ' },
    ])('$name on a parent that cannot be chosen enters it', async ({ key }) => {
      const onValueChange = vi.fn()
      const { user } = await render(<Location rootProps={{ onValueChange }} />)

      await openOn(user)
      await user.keyboard(key)
      expect(item('japan')).toHaveFocus()
      await user.keyboard(key)
      expect(item('tokyo')).toHaveFocus()
      expect(onValueChange).not.toHaveBeenCalled()
      expect(trigger()).toHaveAttribute('aria-expanded', 'true')
    })

    it('a press on a parent that cannot be chosen highlights it and opens its column', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Location rootProps={{ onValueChange }} />)

      await openOn(user)
      await user.click(item('europe'))
      expect(item('europe')).toHaveAttribute('data-highlighted')
      expect(item('europe')).toHaveAttribute('aria-expanded', 'true')
      expect(shownColumns()).toEqual(['column-root', 'column-europe'])
      await settle()
      expect(onValueChange).not.toHaveBeenCalled()
      expect(trigger()).toHaveAttribute('aria-expanded', 'true')
    })

    it('pointerdown alone does nothing; a press acts on click', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Location rootProps={{ onValueChange }} />)

      await openOn(user)
      await user.click(item('japan'))
      await user.pointer({ keys: '[MouseLeft>]', target: item('tokyo') })
      await settle()
      expect(onValueChange).not.toHaveBeenCalled()
      expect(trigger()).toHaveAttribute('aria-expanded', 'true')
      await user.pointer({ keys: '[/MouseLeft]', target: item('tokyo') })
      expect(values(onValueChange)).toEqual(['tokyo'])
    })

    it.each([
      { name: 'Enter', key: '{Enter}' },
      { name: 'Space', key: ' ' },
    ])('with allowParentSelection, $name selects a parent and closes', async ({ key }) => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Location rootProps={{ allowParentSelection: true, onValueChange }} />,
      )

      await openOn(user)
      await user.keyboard('{ArrowRight}')
      expect(item('japan')).toHaveFocus()
      expect(item('japan')).toHaveAttribute('aria-selected', 'false')
      expect(item('japan')).toHaveAttribute('data-selectable')
      await user.keyboard(key)
      expect(values(onValueChange)).toEqual(['japan'])
      expect(details(onValueChange).reason).toBe('item-press')
      await closed()
      expect(valueText()).toBe('Asia / Japan')
    })

    it('with allowParentSelection, a press selects a parent and keeps the popup open with its column shown', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Location rootProps={{ allowParentSelection: true, onValueChange }} />,
      )

      await openOn(user)
      await user.click(item('japan'))
      expect(values(onValueChange)).toEqual(['japan'])
      expect(details(onValueChange).reason).toBe('item-press')
      await settle()
      expect(trigger()).toHaveAttribute('aria-expanded', 'true')
      expect(item('japan')).toHaveAttribute('aria-selected', 'true')
      expect(shownColumns()).toEqual(['column-root', 'column-asia', 'column-japan'])
      expect(valueText()).toBe('Asia / Japan')
    })

    it('with allowParentSelection, Right still enters a parent', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Location rootProps={{ allowParentSelection: true, onValueChange }} />,
      )

      await openOn(user)
      await user.keyboard('{ArrowRight}{ArrowRight}')
      expect(item('tokyo')).toHaveFocus()
      expect(onValueChange).not.toHaveBeenCalled()
    })

    it('isItemSelectable refusing a parent wins over allowParentSelection', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Location
          rootProps={{
            allowParentSelection: true,
            isItemSelectable: (value: string) => value !== 'japan',
            onValueChange,
          }}
        />,
      )

      await openOn(user)
      await user.keyboard('{ArrowRight}')
      expect(item('japan')).not.toHaveAttribute('aria-selected')
      expect(item('japan')).not.toHaveAttribute('data-selectable')
      expect(item('korea')).toHaveAttribute('aria-selected', 'false')
      await user.keyboard('{Enter}')
      expect(item('tokyo')).toHaveFocus()
      expect(onValueChange).not.toHaveBeenCalled()
    })

    it('isItemSelectable accepting a parent and refusing a leaf decides without allowParentSelection', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Location
          rootProps={{
            isItemSelectable: (value: string) => value === 'japan' || value === 'osaka',
            onValueChange,
          }}
        />,
      )

      await openOn(user)
      await user.keyboard('{ArrowRight}{ArrowRight}')
      expect(item('tokyo')).toHaveFocus()
      expect(item('tokyo')).not.toHaveAttribute('aria-selected')
      await user.keyboard('{Enter}')
      await settle()
      expect(onValueChange).not.toHaveBeenCalled()
      expect(trigger()).toHaveAttribute('aria-expanded', 'true')

      await user.keyboard('{ArrowLeft}{Enter}')
      expect(values(onValueChange)).toEqual(['japan'])
      await closed()
    })
  })

  describe('multiple choice', () => {
    it('Space toggles a selectable leaf, reports arrays and keeps the popup open', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Location rootProps={{ multiple: true, onValueChange }} />)

      await openOn(user)
      await user.keyboard('{ArrowRight}{ArrowRight} ')
      expect(item('tokyo')).toHaveAttribute('aria-selected', 'true')
      await user.keyboard('{ArrowDown} ')
      await user.keyboard('{ArrowUp} ')
      expect(values(onValueChange)).toEqual([['tokyo'], ['tokyo', 'osaka'], ['osaka']])
      expect(reasons(onValueChange)).toEqual(['item-press', 'item-press', 'item-press'])
      await settle()
      expect(trigger()).toHaveAttribute('aria-expanded', 'true')
      expect(item('tokyo')).toHaveFocus()
      expect(valueText()).toBe('Asia / Japan / Osaka')
    })

    it('Enter toggles a selectable leaf and enters a parent', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Location rootProps={{ multiple: true, onValueChange }} />)

      await openOn(user)
      await user.keyboard('{Enter}')
      expect(item('japan')).toHaveFocus()
      await user.keyboard('{Enter}')
      expect(item('tokyo')).toHaveFocus()
      expect(onValueChange).not.toHaveBeenCalled()
      await user.keyboard('{Enter}')
      expect(values(onValueChange)).toEqual([['tokyo']])
      await settle()
      expect(trigger()).toHaveAttribute('aria-expanded', 'true')
    })

    it('Space on a parent that cannot be chosen enters it', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Location rootProps={{ multiple: true, onValueChange }} />)

      await openOn(user)
      await user.keyboard(' ')
      expect(item('japan')).toHaveFocus()
      expect(onValueChange).not.toHaveBeenCalled()
    })

    it('a press toggles a leaf, opens a parent and keeps the popup open', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Location rootProps={{ multiple: true, onValueChange }} />)

      await openOn(user)
      await user.click(item('japan'))
      expect(shownColumns()).toEqual(['column-root', 'column-asia', 'column-japan'])
      expect(onValueChange).not.toHaveBeenCalled()
      await user.click(item('tokyo'))
      await user.click(item('kyoto'))
      await user.click(item('tokyo'))
      expect(values(onValueChange)).toEqual([['tokyo'], ['tokyo', 'kyoto'], ['kyoto']])
      await settle()
      expect(trigger()).toHaveAttribute('aria-expanded', 'true')
    })

    it('without cascade, a parent chosen with allowParentSelection is selected on its own with aria-selected', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Location rootProps={{ multiple: true, allowParentSelection: true, onValueChange }} />,
      )

      await openOn(user)
      await user.keyboard('{ArrowRight} ')
      expect(values(onValueChange)).toEqual([['japan']])
      expect(item('japan')).toHaveAttribute('aria-selected', 'true')
      await user.keyboard('{ArrowRight}')
      expect(item('tokyo')).toHaveFocus()
      expect(item('tokyo')).toHaveAttribute('aria-selected', 'false')
      expect(
        screen.queryAllByRole('treeitem').filter((e) => e.hasAttribute('aria-checked')),
      ).toEqual([])
    })

    it('disallowEmptySelection keeps the last selected item', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Location
          rootProps={{
            multiple: true,
            disallowEmptySelection: true,
            defaultValue: ['tokyo'],
            onValueChange,
          }}
        />,
      )

      await openOn(user, 'tokyo')
      await user.keyboard(' ')
      await user.click(item('tokyo'))
      expect(onValueChange).not.toHaveBeenCalled()
      expect(item('tokyo')).toHaveAttribute('aria-selected', 'true')

      await user.keyboard('{ArrowDown} {ArrowUp} ')
      expect(values(onValueChange)).toEqual([['tokyo', 'osaka'], ['osaka']])
    })

    describe('prop: cascade', () => {
      const cascadeProps = { multiple: true, cascade: true }

      it('items use aria-checked, never aria-selected, and every enabled parent is checkable', async () => {
        const { user } = await render(<Location rootProps={cascadeProps} />)

        await openOn(user)
        expect(item('asia')).toHaveAttribute('aria-checked', 'false')
        expect(item('asia')).toHaveAttribute('data-selectable')
        expect(item('japan')).toHaveAttribute('aria-checked', 'false')
        expect(
          screen.queryAllByRole('treeitem').filter((e) => e.hasAttribute('aria-selected')),
        ).toEqual([])
      })

      it('Space on a parent checks it and its enabled descendants, and its own parent becomes mixed', async () => {
        const onValueChange = vi.fn()
        const { user } = await render(
          <Location
            rootProps={{ ...cascadeProps, onValueChange }}
            options={{ keepIndicators: true }}
          />,
        )

        await openOn(user)
        await user.keyboard('{ArrowRight} ')
        expect(item('japan')).toHaveAttribute('aria-checked', 'true')
        expect(item('japan')).toHaveAttribute('data-checked')
        expect(item('asia')).toHaveAttribute('aria-checked', 'mixed')
        expect(item('asia')).toHaveAttribute('data-indeterminate')
        expect(indicator('asia')).toHaveAttribute('data-indeterminate')
        expect(item('tokyo')).toHaveAttribute('aria-checked', 'true')
        expect(item('osaka')).toHaveAttribute('aria-checked', 'true')
        expect(item('kyoto')).toHaveAttribute('aria-checked', 'true')
        expect(item('japan')).toHaveFocus()
        await settle()
        expect(trigger()).toHaveAttribute('aria-expanded', 'true')
      })

      it('Enter on a checkable parent enters it', async () => {
        const onValueChange = vi.fn()
        const { user } = await render(<Location rootProps={{ ...cascadeProps, onValueChange }} />)

        await openOn(user)
        await user.keyboard('{Enter}')
        expect(item('japan')).toHaveFocus()
        expect(onValueChange).not.toHaveBeenCalled()
      })

      it('a press on a parent opens it, and a press on its ItemIndicator toggles it', async () => {
        const onValueChange = vi.fn()
        const { user } = await render(
          <Location
            rootProps={{ ...cascadeProps, onValueChange }}
            options={{ keepIndicators: true }}
          />,
        )

        await openOn(user)
        await user.click(item('japan'))
        expect(shownColumns()).toEqual(['column-root', 'column-asia', 'column-japan'])
        expect(onValueChange).not.toHaveBeenCalled()
        await user.click(indicator('japan'))
        expect(sorted(values(onValueChange)[0])).toEqual(['japan', 'kyoto', 'osaka', 'tokyo'])
        expect(item('japan')).toHaveAttribute('aria-checked', 'true')
        await user.click(indicator('japan'))
        expect(values(onValueChange)[1]).toEqual([])
        await settle()
        expect(trigger()).toHaveAttribute('aria-expanded', 'true')
      })

      it.each([
        { cascadeValue: 'all', expected: ['japan', 'kyoto', 'osaka', 'tokyo'] },
        { cascadeValue: 'parents', expected: ['japan'] },
        { cascadeValue: 'leaves', expected: ['kyoto', 'osaka', 'tokyo'] },
      ])(
        'cascadeValue "$cascadeValue" reports $expected when Japan is checked',
        async ({ cascadeValue, expected }) => {
          const onValueChange = vi.fn()
          const { user } = await render(
            <Location rootProps={{ ...cascadeProps, cascadeValue, onValueChange }} />,
          )

          await openOn(user)
          await user.keyboard('{ArrowRight} ')
          expect(sorted(values(onValueChange)[0])).toEqual(expected)
        },
      )

      it('the default cascadeValue is "all"', async () => {
        const onValueChange = vi.fn()
        const { user } = await render(<Location rootProps={{ ...cascadeProps, onValueChange }} />)

        await openOn(user)
        await user.keyboard('{ArrowRight}{ArrowDown} ')
        expect(sorted(values(onValueChange)[0])).toEqual(['busan', 'korea', 'seoul'])
      })

      it.each([{ cascadeValue: 'all' }, { cascadeValue: 'parents' }, { cascadeValue: 'leaves' }])(
        'with cascadeValue "$cascadeValue", the Value text lists the topmost checked items',
        async ({ cascadeValue }) => {
          const { user } = await render(<Location rootProps={{ ...cascadeProps, cascadeValue }} />)

          await openOn(user)
          await user.keyboard('{ArrowRight} ')
          expect(valueText()).toBe('Asia / Japan')
          await user.keyboard('{ArrowDown} ')
          expect(item('asia')).toHaveAttribute('aria-checked', 'true')
          expect(valueText()).toBe('Asia')
        },
      )

      it.each([{ cascadeValue: 'all' }, { cascadeValue: 'parents' }, { cascadeValue: 'leaves' }])(
        'with cascadeValue "$cascadeValue", a disabled unchecked child keeps its parent unchecked and out of the value',
        async ({ cascadeValue }) => {
          const onValueChange = vi.fn()
          const { user } = await render(
            <Location
              rootProps={{
                ...cascadeProps,
                cascadeValue,
                onValueChange,
                isItemDisabled: (value: string) => value === 'kyoto',
              }}
            />,
          )

          await openOn(user)
          await user.keyboard('{ArrowRight} ')
          expect(item('tokyo')).toHaveAttribute('aria-checked', 'true')
          expect(item('osaka')).toHaveAttribute('aria-checked', 'true')
          expect(item('kyoto')).toHaveAttribute('aria-checked', 'false')
          expect(item('japan')).not.toHaveAttribute('aria-checked', 'true')
          expect(item('asia')).not.toHaveAttribute('aria-checked', 'true')
          expect(sorted(values(onValueChange)[0])).toEqual(['osaka', 'tokyo'])
        },
      )

      it('checking a parent checks its descendants whose column is not open', async () => {
        const onValueChange = vi.fn()
        const { user } = await render(<Location rootProps={{ ...cascadeProps, onValueChange }} />)

        await openOn(user)
        await user.keyboard(' ')
        expect(item('asia')).toHaveAttribute('aria-checked', 'true')
        expect(sorted(values(onValueChange)[0])).toEqual(
          sorted(['asia', 'japan', 'korea', ...CHILDREN.japan, ...CHILDREN.korea]),
        )
        await user.keyboard('{ArrowRight}{ArrowDown}')
        expect(item('korea')).toHaveFocus()
        expect(item('seoul')).toHaveAttribute('aria-checked', 'true')
        expect(item('busan')).toHaveAttribute('aria-checked', 'true')
      })
    })
  })

  describe('opening', () => {
    it.each([
      { name: 'Enter', key: '{Enter}' },
      { name: 'Space', key: ' ' },
      { name: 'ArrowDown', key: '{ArrowDown}' },
      { name: 'ArrowUp', key: '{ArrowUp}' },
    ])('$name opens on the selected item with its path open', async ({ key }) => {
      const onOpenChange = vi.fn()
      const { user } = await render(
        <Location rootProps={{ defaultValue: 'osaka', onOpenChange }} />,
      )

      await focus(trigger())
      await user.keyboard(key)
      await screen.findByRole('tree')
      await waitFor(() => {
        expect(item('osaka')).toHaveFocus()
      })
      expect(shownColumns()).toEqual(['column-root', 'column-asia', 'column-japan'])
      expect(item('asia')).toHaveAttribute('aria-expanded', 'true')
      expect(item('japan')).toHaveAttribute('aria-expanded', 'true')
      expect(values(onOpenChange)).toEqual([true])
      expect(details(onOpenChange).reason).toBe('list-navigation')
    })

    it.each([
      { name: 'Enter', key: '{Enter}' },
      { name: 'Space', key: ' ' },
      { name: 'ArrowDown', key: '{ArrowDown}' },
    ])('$name opens on the first item when nothing is selected', async ({ key }) => {
      const { user } = await render(<Location />)

      await focus(trigger())
      await user.keyboard(key)
      await waitFor(() => {
        expect(item('asia')).toHaveFocus()
      })
      expect(shownColumns()).toEqual(['column-root', 'column-asia'])
    })

    it('ArrowUp opens on the last item of the first column when nothing is selected', async () => {
      const { user } = await render(<Location />)

      await focus(trigger())
      await user.keyboard('{ArrowUp}')
      await waitFor(() => {
        expect(item('antarctica')).toHaveFocus()
      })
      expect(shownColumns()).toEqual(['column-root'])
    })

    it('a press opens with reason trigger-press on the selected item', async () => {
      const onOpenChange = vi.fn()
      const { user } = await render(
        <Location rootProps={{ defaultValue: 'paris', onOpenChange }} />,
      )

      await openOn(user, 'paris')
      expect(shownColumns()).toEqual(['column-root', 'column-europe', 'column-france'])
      expect(details(onOpenChange).reason).toBe('trigger-press')
    })

    it('with multiple, opens on the first selected item in the order of the data', async () => {
      const { user } = await render(
        <Location rootProps={{ multiple: true, defaultValue: ['paris', 'osaka'] }} />,
      )

      await openOn(user, 'osaka')
      expect(shownColumns()).toEqual(['column-root', 'column-asia', 'column-japan'])
    })

    it('a value that is not in the data opens on the first item', async () => {
      const { user } = await render(<Location rootProps={{ defaultValue: 'atlantis' }} />)

      await openOn(user, 'asia')
      expect(valueText()).toBe('Atlantis')
    })

    it('the closed Trigger does no typeahead', async () => {
      const onValueChange = vi.fn()
      const onOpenChange = vi.fn()
      const { user } = await render(<Location rootProps={{ onValueChange, onOpenChange }} />)

      await focus(trigger())
      await user.keyboard('e')
      await settle()
      expect(queryTree()).toBe(null)
      expect(onOpenChange).not.toHaveBeenCalled()
      expect(onValueChange).not.toHaveBeenCalled()
      expect(valueText()).toBe('Choose a city')

      await user.keyboard('{Enter}')
      await waitFor(() => {
        expect(item('asia')).toHaveFocus()
      })
    })
  })

  describe('closing', () => {
    it('Escape closes the popup with reason escape-key and focuses the Trigger', async () => {
      const onOpenChange = vi.fn()
      const { user } = await render(<Location rootProps={{ onOpenChange }} />)

      await openOn(user)
      await user.keyboard('{ArrowRight}')
      await user.keyboard('{Escape}')
      await waitFor(() => {
        expect(queryTree()).toBe(null)
      })
      expect(values(onOpenChange)).toEqual([true, false])
      expect(details(onOpenChange).reason).toBe('escape-key')
      expect(trigger()).toHaveFocus()
    })

    it.each([
      { name: 'Tab', key: '{Tab}' },
      { name: 'Shift+Tab', key: '{Shift>}{Tab}{/Shift}' },
    ])('$name closes the popup with reason focus-out and chooses nothing', async ({ key }) => {
      const onOpenChange = vi.fn()
      const onValueChange = vi.fn()
      const { user } = await render(<Location rootProps={{ onOpenChange, onValueChange }} />)

      await openOn(user)
      await user.keyboard('{ArrowRight}{ArrowRight}')
      expect(item('tokyo')).toHaveFocus()
      await user.keyboard(key)
      await closed()
      expect(values(onOpenChange)).toEqual([true, false])
      expect(details(onOpenChange).reason).toBe('focus-out')
      expect(onValueChange).not.toHaveBeenCalled()
      expect(valueText()).toBe('Choose a city')
    })

    it('an outside press closes the popup with reason outside-press', async () => {
      const onOpenChange = vi.fn()
      const onValueChange = vi.fn()
      const { user } = await render(<Location rootProps={{ onOpenChange, onValueChange }} />)

      await openOn(user)
      await user.click(document.body)
      await closed()
      expect(values(onOpenChange)).toEqual([true, false])
      expect(details(onOpenChange).reason).toBe('outside-press')
      expect(onValueChange).not.toHaveBeenCalled()
    })
  })

  describe('lazy children', () => {
    it('highlighting a parent whose children are not loaded calls loadChildren with a signal, marks it loading and announces it; the column shows when they load', async () => {
      const gate = deferred<string[]>()
      const load = vi.fn((_value: string, _options: { signal: AbortSignal }) => gate.promise)
      const { user } = await render(<LazyLocation load={load} />)

      await openOn(user)
      expect(load).toHaveBeenCalledTimes(1)
      expect(load.mock.calls[0][0]).toBe('asia')
      expect(load.mock.calls[0][1].signal).toBeInstanceOf(AbortSignal)
      expect(item('asia')).toHaveAttribute('data-loading')
      expect(itemIcon('asia')).toHaveAttribute('data-loading')
      expect(item('asia')).toHaveAttribute('aria-expanded', 'false')
      expect(tree()).toHaveAttribute('aria-busy', 'true')
      await waitFor(() => {
        expect(announced()).toBe('Loading Asia')
      })

      await act(async () => {
        gate.resolve(['japan', 'korea'])
      })
      await settle()
      expect(item('asia')).toHaveAttribute('aria-expanded', 'true')
      expect(item('asia')).not.toHaveAttribute('data-loading')
      expect(tree()).not.toHaveAttribute('aria-busy', 'true')
      expect(itemsOf(column('asia'))).toEqual(['japan', 'korea'])
      expect(item('asia').getAttribute('aria-owns')).toBe(column('asia').id)
      await waitFor(() => {
        expect(announced()).toBe('Asia loaded, 2 items')
      })
    })

    it('announces "Asia loaded, 1 item" for one child', async () => {
      const load = vi.fn(async (value: string) => (value === 'asia' ? ['japan'] : []))
      const { user } = await render(<LazyLocation load={load} />)

      await openOn(user)
      await settle()
      await waitFor(() => {
        expect(announced()).toBe('Asia loaded, 1 item')
      })
    })

    it('moving the highlight away aborts the load and starts the next one', async () => {
      const load = vi.fn(
        (_value: string, _options: { signal: AbortSignal }) => new Promise<string[]>(() => {}),
      )
      const { user } = await render(<LazyLocation load={load} />)

      await openOn(user)
      const { signal } = load.mock.calls[0][1]
      expect(signal.aborted).toBe(false)
      await user.keyboard('{ArrowDown}')
      expect(signal.aborted).toBe(true)
      expect(item('asia')).not.toHaveAttribute('data-loading')
      expect(load).toHaveBeenCalledTimes(2)
      expect(load.mock.calls[1][0]).toBe('europe')
    })

    it('Right waits for the children, then focuses the first one', async () => {
      const gate = deferred<string[]>()
      const load = vi.fn((value: string) =>
        value === 'asia' ? gate.promise : new Promise<string[]>(() => {}),
      )
      const { user } = await render(<LazyLocation load={load} />)

      await openOn(user)
      await user.keyboard('{ArrowRight}')
      await settle()
      expect(item('asia')).toHaveFocus()
      expect(queryItem('japan')).toBe(null)

      await act(async () => {
        gate.resolve(['japan', 'korea'])
      })
      await settle()
      await waitFor(() => {
        expect(item('japan')).toHaveFocus()
      })
    })

    it('an empty result makes the item a leaf and announces "Asia is empty"', async () => {
      const load = vi.fn(async () => [] as string[])
      const { user } = await render(<LazyLocation load={load} />)

      await openOn(user)
      await settle()
      expect(item('asia')).not.toHaveAttribute('aria-expanded')
      expect(item('asia')).toHaveAttribute('data-leaf')
      expect(queryItemIcon('asia')).toBe(null)
      expect(shownColumns()).toEqual(['column-root'])
      await waitFor(() => {
        expect(announced()).toBe('Asia is empty')
      })

      await user.keyboard('{ArrowRight}')
      await settle()
      expect(load).toHaveBeenCalledTimes(1)
      expect(item('asia')).toHaveFocus()
    })

    it.each([
      { name: 'Right', run: (user: any) => user.keyboard('{ArrowRight}') },
      { name: 'Enter', run: (user: any) => user.keyboard('{Enter}') },
      { name: 'a press', run: (user: any) => user.click(item('asia')) },
    ])(
      'a rejection sets data-load-error, calls onLoadChildrenError and is announced; $name retries',
      async ({ run }) => {
        const error = new Error('offline')
        let calls = 0
        const load = vi.fn(async (value: string) => {
          calls += 1
          if (calls === 1) {
            throw error
          }
          return value === 'asia' ? ['japan', 'korea'] : new Promise<string[]>(() => {})
        })
        const onLoadChildrenError = vi.fn()
        const { user } = await render(
          <LazyLocation load={load} rootProps={{ onLoadChildrenError }} />,
        )

        await openOn(user)
        await settle()
        expect(item('asia')).toHaveAttribute('data-load-error')
        expect(itemIcon('asia')).toHaveAttribute('data-load-error')
        expect(item('asia')).toHaveAttribute('aria-expanded', 'false')
        expect(item('asia')).not.toHaveAttribute('data-loading')
        expect(onLoadChildrenError).toHaveBeenCalledTimes(1)
        expect(onLoadChildrenError).toHaveBeenCalledWith('asia', error)
        await waitFor(() => {
          expect(announced()).toBe('Asia could not be loaded')
        })

        await run(user)
        await settle()
        expect(load.mock.calls.filter((call) => call[0] === 'asia')).toHaveLength(2)
        expect(item('asia')).not.toHaveAttribute('data-load-error')
        expect(item('asia')).toHaveAttribute('aria-expanded', 'true')
        expect(itemsOf(column('asia'))).toEqual(['japan', 'korea'])
      },
    )

    it("a checked parent's children are checked when they load", async () => {
      const load = vi.fn(async (value: string) =>
        value === 'asia' ? ['japan', 'korea'] : new Promise<string[]>(() => {}),
      )
      const { user } = await render(
        <LazyLocation
          load={load}
          rootProps={{ multiple: true, cascade: true, defaultValue: ['asia'] }}
        />,
      )

      await openOn(user)
      await settle()
      expect(item('asia')).toHaveAttribute('aria-checked', 'true')
      expect(item('japan')).toHaveAttribute('aria-checked', 'true')
      expect(item('korea')).toHaveAttribute('aria-checked', 'true')
    })

    it("the status region is the tree's next sibling, polite and atomic, and silent at first", async () => {
      const { user } = await render(<Location />)

      await openOn(user)
      expect(status()).toHaveAttribute('role', 'status')
      expect(status()).toHaveAttribute('aria-live', 'polite')
      expect(status()).toHaveAttribute('aria-atomic', 'true')
      expect(tree().querySelector('[role="status"]')).toBe(null)
      await settle()
      expect(announced()).toBe('')
    })

    it('selection and moving through the columns are not announced', async () => {
      const { user } = await render(<Location rootProps={{ multiple: true }} />)

      await openOn(user)
      await user.keyboard('{ArrowRight}{ArrowRight} {ArrowLeft}{ArrowDown}')
      await settle()
      expect(announced()).toBe('')
    })

    it('labels overrides the loading texts', async () => {
      const load = vi.fn(async () => [] as string[])
      const { user } = await render(
        <LazyLocation load={load} rootProps={{ labels: { empty: '{name} has nothing' } }} />,
      )

      await openOn(user)
      await settle()
      await waitFor(() => {
        expect(announced()).toBe('Asia has nothing')
      })
    })
  })

  describe('hover', () => {
    it('without expandOnHover, resting on an item moves nothing', async () => {
      const { user } = await render(<Location />)

      await openOn(user)
      await user.hover(item('europe'))
      await wait(300)
      expect(highlighted()).toBe('asia')
      expect(shownColumns()).toEqual(['column-root', 'column-asia'])
    })

    it('with expandOnHover, resting expandDelay on an item moves the highlight and the open path there', async () => {
      const onHighlightChange = vi.fn()
      const { user } = await render(
        <Location rootProps={{ expandOnHover: true, expandDelay: 200, onHighlightChange }} />,
      )

      await openOn(user)
      onHighlightChange.mockClear()
      await user.hover(item('europe'))
      expect(highlighted()).toBe('asia')
      await waitFor(() => {
        expect(highlighted()).toBe('europe')
      })
      expect(shownColumns()).toEqual(['column-root', 'column-europe'])
      expect(values(onHighlightChange)).toEqual(['europe'])
    })

    it('hover never selects', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Location
          rootProps={{
            expandOnHover: true,
            expandDelay: 0,
            onValueChange,
            allowParentSelection: true,
          }}
        />,
      )

      await openOn(user)
      await user.hover(item('japan'))
      await waitFor(() => {
        expect(highlighted()).toBe('japan')
      })
      await user.hover(item('tokyo'))
      await waitFor(() => {
        expect(highlighted()).toBe('tokyo')
      })
      await wait(100)
      expect(onValueChange).not.toHaveBeenCalled()
      expect(trigger()).toHaveAttribute('aria-expanded', 'true')
    })

    it.skipIf(isJSDOM)(
      'a diagonal move toward the next column across a sibling keeps the open path',
      async () => {
        const onHighlightChange = vi.fn()
        const { user } = await render(
          <Location
            rootProps={{ expandOnHover: true, expandDelay: 100, onHighlightChange }}
            options={{
              positionerProps: { side: 'bottom', align: 'start', sideOffset: 0 },
              columnsProps: { style: { display: 'flex' } },
              popupProps: { style: { padding: 0 } },
              itemProps: Object.fromEntries(
                ['asia', 'europe', 'antarctica', 'japan', 'korea'].map((value) => [
                  value,
                  { style: { height: 40, width: 160, boxSizing: 'border-box' } },
                ]),
              ),
            }}
          />,
        )

        await openOn(user)
        await user.hover(item('asia'))
        const start = item('asia').getBoundingClientRect()
        const end = item('korea').getBoundingClientRect()
        const sibling = item('europe').getBoundingClientRect()
        expect(end.left).toBeGreaterThanOrEqual(sibling.right - 1)
        onHighlightChange.mockClear()

        const from = { x: start.right - 10, y: start.top + start.height / 2 }
        const to = { x: end.left + 10, y: end.top + end.height / 2 }
        const steps = 8
        for (let step = 1; step <= steps; step += 1) {
          const x = from.x + ((to.x - from.x) * step) / steps
          const y = from.y + ((to.y - from.y) * step) / steps
          const target = document.elementFromPoint(x, y) as HTMLElement
          await user.pointer({ target, coords: { clientX: x, clientY: y } })
          if (sibling.top <= y && y <= sibling.bottom && x <= sibling.right) {
            await wait(40)
          }
        }
        await wait(250)
        expect(values(onHighlightChange)).not.toContain('europe')
        expect(item('asia')).toHaveAttribute('aria-expanded', 'true')
        expect(highlighted()).toBe('korea')
      },
    )
  })

  describe('search', () => {
    it('opening focuses the Input; aria-activedescendant names the highlighted item and focus stays in the Input', async () => {
      const { user } = await render(<Location options={{ input: true }} />)

      const element = await openWithInput(user)
      expect(input()).toHaveAttribute('type', 'text')
      expect(input()).toHaveAttribute('aria-autocomplete', 'list')
      expect(input().getAttribute('aria-controls')).toBe(element.id)
      expect(activeDescendant()).toBe('asia')
      expect(item('asia')).toHaveAttribute('data-highlighted')
      expect(item('asia')).not.toHaveAttribute('tabindex')

      await user.keyboard('{ArrowDown}')
      expect(activeDescendant()).toBe('europe')
      expect(input()).toHaveFocus()
      expect(shownColumns()).toEqual(['column-root', 'column-europe'])
    })

    it('opening highlights the selected item with its path open', async () => {
      const { user } = await render(
        <Location rootProps={{ defaultValue: 'osaka' }} options={{ input: true }} />,
      )

      await openWithInput(user)
      expect(activeDescendant()).toBe('osaka')
      expect(shownColumns()).toEqual(['column-root', 'column-asia', 'column-japan'])
    })

    it('Right and Left move through the columns while the query is empty', async () => {
      const { user } = await render(<Location options={{ input: true }} />)

      await openWithInput(user)
      await user.keyboard('{ArrowRight}')
      expect(activeDescendant()).toBe('japan')
      expect(shownColumns()).toEqual(['column-root', 'column-asia', 'column-japan'])
      await user.keyboard('{ArrowLeft}')
      expect(activeDescendant()).toBe('asia')
      expect(input()).toHaveFocus()
    })

    it('typing shows one results column of the selectable items whose path matches, at level 1, with their paths as text', async () => {
      const { user } = await render(<Location options={{ input: true }} />)

      const element = await openWithInput(user)
      const id = element.id
      await user.keyboard('japan')
      expect(input().value).toBe('japan')
      expect(shownColumns()).toEqual(['results'])
      const results = screen.getByTestId('results')
      expect(results).toHaveAttribute('role', 'none')
      expect(results).toHaveAttribute('data-results')
      expect(tree()).toHaveAttribute('data-filtering')
      expect(tree().id).toBe(id)
      expect(input().getAttribute('aria-controls')).toBe(id)
      expect(itemsOf(results)).toEqual(['tokyo', 'osaka', 'kyoto'])
      ;['tokyo', 'osaka', 'kyoto'].forEach((value, index) => {
        expect(item(value)).toHaveAttribute('aria-level', '1')
        expect(item(value)).toHaveAttribute('aria-posinset', String(index + 1))
        expect(item(value)).toHaveAttribute('aria-setsize', '3')
        expect(item(value)).not.toHaveAttribute('aria-expanded')
        expect(item(value)).not.toHaveAttribute('aria-owns')
      })
      expect(screen.getByTestId('text-tokyo').textContent).toBe('Asia / Japan / Tokyo')
      expect(queryItem('japan')).toBe(null)
    })

    it('matches anywhere in the path, ignoring case and diacritics', async () => {
      const { user } = await render(<Location options={{ input: true }} />)

      await openWithInput(user)
      await user.keyboard('TÓ')
      expect(itemsOf(screen.getByTestId('results'))).toEqual(['tokyo', 'kyoto'])
    })

    it('Home, End, Up and Down move the highlight through the results', async () => {
      const { user } = await render(<Location options={{ input: true }} />)

      await openWithInput(user)
      await user.keyboard('japan')
      await user.keyboard('{Home}')
      expect(activeDescendant()).toBe('tokyo')
      await user.keyboard('{End}')
      expect(activeDescendant()).toBe('kyoto')
      await user.keyboard('{ArrowUp}')
      expect(activeDescendant()).toBe('osaka')
      expect(input().value).toBe('japan')
    })

    it('leaves Enter to the IME when confirming a search candidate', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Location rootProps={{ onValueChange }} options={{ input: true }} />,
      )

      await openWithInput(user)
      await user.keyboard('japan{End}')
      await fireEvent.keyDown(input(), { key: 'Enter', isComposing: true })
      expect(composingKey(input(), 'Enter')).toBe(true)
      expect(onValueChange).not.toHaveBeenCalled()
      expect(input().value).toBe('japan')
    })

    it('Enter selects the highlighted result, closes and clears the query', async () => {
      const onValueChange = vi.fn()
      const onInputValueChange = vi.fn()
      const { user } = await render(
        <Location rootProps={{ onValueChange, onInputValueChange }} options={{ input: true }} />,
      )

      await openWithInput(user)
      await user.keyboard('japan{End}{Enter}')
      expect(values(onValueChange)).toEqual(['kyoto'])
      expect(details(onValueChange).reason).toBe('item-press')
      await closed()
      expect(valueText()).toBe('Asia / Japan / Kyoto')
      expect(values(onInputValueChange).at(-1)).toBe('')

      await openWithInput(user)
      expect(input().value).toBe('')
      expect(shownColumns()).toEqual(['column-root', 'column-asia', 'column-japan'])
    })

    it('with multiple, a choice keeps the query and the results', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Location rootProps={{ multiple: true, onValueChange }} options={{ input: true }} />,
      )

      await openWithInput(user)
      await user.keyboard('japan{End}{Enter}')
      expect(values(onValueChange)).toEqual([['kyoto']])
      expect(input().value).toBe('japan')
      expect(shownColumns()).toEqual(['results'])
      await user.keyboard('{Home}{Enter}')
      expect(values(onValueChange).at(-1)).toEqual(['kyoto', 'tokyo'])
      await settle()
      expect(trigger()).toHaveAttribute('aria-expanded', 'true')
    })

    it('Escape clears the query first, with reason input-clear, then closes', async () => {
      const onInputValueChange = vi.fn()
      const onOpenChange = vi.fn()
      const { user } = await render(
        <Location rootProps={{ onInputValueChange, onOpenChange }} options={{ input: true }} />,
      )

      await openWithInput(user)
      await user.keyboard('ja')
      await user.keyboard('{Escape}')
      expect(input().value).toBe('')
      expect(values(onInputValueChange).at(-1)).toBe('')
      expect(details(onInputValueChange).reason).toBe('input-clear')
      await settle()
      expect(trigger()).toHaveAttribute('aria-expanded', 'true')
      expect(shownColumns()).toEqual(['column-root', 'column-asia'])
      expect(values(onOpenChange)).toEqual([true])

      await user.keyboard('{Escape}')
      await closed()
      expect(details(onOpenChange).reason).toBe('escape-key')
    })

    it('Left and Right move the caret while there is a query', async () => {
      const { user } = await render(<Location options={{ input: true }} />)

      await openWithInput(user)
      await user.keyboard('ja')
      const before = activeDescendant()
      expect(input().selectionStart).toBe(2)
      await user.keyboard('{ArrowLeft}')
      expect(input().selectionStart).toBe(1)
      expect(activeDescendant()).toBe(before)
      await user.keyboard('{ArrowRight}')
      expect(input().selectionStart).toBe(2)
      expect(activeDescendant()).toBe(before)
      expect(shownColumns()).toEqual(['results'])
    })

    it('printable characters type into the Input and do no typeahead', async () => {
      const { user } = await render(
        <Location rootProps={{ filter: null }} options={{ input: true }} />,
      )

      await openWithInput(user)
      await user.keyboard('e')
      expect(input().value).toBe('e')
      expect(activeDescendant()).toBe('asia')
    })

    it('filter={null} with filteredItems shows the given results, a value outside the data by its label', async () => {
      const { user } = await render(
        <Location
          rootProps={{ filter: null, filteredItems: ['paris', 'atlantis'] }}
          options={{ input: true }}
        />,
      )

      await openWithInput(user)
      await user.keyboard('zz')
      expect(itemsOf(screen.getByTestId('results'))).toEqual(['paris', 'atlantis'])
      expect(screen.getByTestId('text-paris').textContent).toBe('Europe / France / Paris')
      expect(screen.getByTestId('text-atlantis').textContent).toBe('Atlantis')
    })

    it('filter={null} without filteredItems leaves the columns as they are', async () => {
      const { user } = await render(
        <Location rootProps={{ filter: null }} options={{ input: true }} />,
      )

      await openWithInput(user)
      await user.keyboard('zz')
      expect(shownColumns()).toEqual(['column-root', 'column-asia'])
    })

    it('a custom filter receives the item, the query and the path text', async () => {
      const filter = vi.fn(
        (value: string, query: string, itemToString: (value: string) => string) =>
          itemToString(value).startsWith(query),
      )
      const { user } = await render(<Location rootProps={{ filter }} options={{ input: true }} />)

      await openWithInput(user)
      await user.keyboard('Europe / G')
      expect(itemsOf(screen.getByTestId('results'))).toEqual(['berlin'])
      const call = filter.mock.calls.filter((entry) => entry[0] === 'berlin').at(-1)!
      expect(call[1]).toBe('Europe / G')
      expect(call[2]('berlin')).toBe('Europe / Germany / Berlin')
    })

    it('shows Cascader.Empty when nothing matches, and only then', async () => {
      const { user } = await render(<Location options={{ input: true }} />)

      await openWithInput(user)
      expect(screen.queryByTestId('empty')).toBe(null)
      await user.keyboard('zzz')
      expect(itemsOf(screen.getByTestId('results'))).toEqual([])
      expect(screen.getByTestId('empty').textContent).toBe('No places')
      expect(tree()).toHaveAttribute('data-empty')
    })

    it('renders Cascader.Status as a polite status region holding the app text', async () => {
      const { user } = await render(
        <Location options={{ input: true, statusChildren: '3 results' }} />,
      )

      await openWithInput(user)
      const region = screen.getByTestId('filter-status')
      expect(region).toHaveAttribute('role', 'status')
      expect(region).toHaveAttribute('aria-live', 'polite')
      expect(region).toHaveAttribute('aria-atomic', 'true')
      expect(region.textContent).toBe('3 results')
    })

    it('reports typing with onInputValueChange and reason input-change, and leaves the value', async () => {
      const onInputValueChange = vi.fn()
      const onValueChange = vi.fn()
      const { user } = await render(
        <Location rootProps={{ onInputValueChange, onValueChange }} options={{ input: true }} />,
      )

      await openWithInput(user)
      await user.keyboard('j')
      expect(values(onInputValueChange)).toEqual(['j'])
      expect(details(onInputValueChange).reason).toBe('input-change')
      expect(onValueChange).not.toHaveBeenCalled()
    })

    it('Enter in the Input acts on the highlighted item and never submits the form', async () => {
      const onSubmit = vi.fn((event: Event) => event.preventDefault())
      const { user } = await render(
        <form onSubmit={onSubmit as any}>
          <Location options={{ input: true }} />
        </form>,
      )

      await openWithInput(user)
      await user.keyboard('{Enter}')
      expect(activeDescendant()).toBe('japan')
      expect(onSubmit).not.toHaveBeenCalled()
    })

    it('a press on an item keeps focus in the Input', async () => {
      const { user } = await render(<Location options={{ input: true }} />)

      await openWithInput(user)
      expect(await fireEvent.mouseDown(item('europe'))).toBe(false)
      await user.click(item('europe'))
      expect(input()).toHaveFocus()
      expect(activeDescendant()).toBe('europe')
      expect(shownColumns()).toEqual(['column-root', 'column-europe'])
    })
  })

  describe('inline', () => {
    it('the Columns are one tab stop on the highlighted item, named by the label, with the open path shown', async () => {
      const { user } = await render(<Inline />)

      expect(shownColumns()).toEqual(['column-root', 'column-asia'])
      expect(tree().getAttribute('aria-labelledby')).toBe(screen.getByTestId('label').id)
      expect(
        screen.queryAllByRole('treeitem').filter((e) => e.getAttribute('tabindex') === '0'),
      ).toEqual([item('asia')])
      await focus(button('Before'))
      await user.tab()
      expect(item('asia')).toHaveFocus()
      await user.tab()
      expect(button('After')).toHaveFocus()
    })

    it('choosing does not close anything and keeps focus', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Inline rootProps={{ onValueChange }} />)

      await focus(button('Before'))
      await user.tab()
      await user.keyboard('{ArrowRight}{ArrowRight}{Enter}')
      expect(values(onValueChange)).toEqual(['tokyo'])
      await settle()
      expect(item('tokyo')).toHaveFocus()
      expect(item('tokyo')).toHaveAttribute('aria-selected', 'true')
      expect(shownColumns()).toEqual(['column-root', 'column-asia', 'column-japan'])
    })

    it('Escape does nothing without a query', async () => {
      const onValueChange = vi.fn()
      const onHighlightChange = vi.fn()
      const { user } = await render(<Inline rootProps={{ onValueChange, onHighlightChange }} />)

      await focus(button('Before'))
      await user.tab()
      await user.keyboard('{ArrowRight}')
      onHighlightChange.mockClear()
      await user.keyboard('{Escape}')
      await settle()
      expect(item('japan')).toHaveFocus()
      expect(onValueChange).not.toHaveBeenCalled()
      expect(onHighlightChange).not.toHaveBeenCalled()
      expect(shownColumns()).toEqual(['column-root', 'column-asia', 'column-japan'])
    })

    it('Escape clears a query in an inline Input and leaves the view', async () => {
      const onInputValueChange = vi.fn()
      const { user } = await render(
        <Inline rootProps={{ onInputValueChange }} options={{ input: true }} />,
      )

      await focus(screen.getByTestId('input'))
      await user.keyboard('ja')
      expect(shownColumns()).toEqual(['results'])
      await user.keyboard('{Escape}')
      expect(input().value).toBe('')
      expect(details(onInputValueChange).reason).toBe('input-clear')
      expect(shownColumns()).toEqual(['column-root', 'column-asia'])
      expect(input()).toHaveFocus()
    })
  })

  describe('virtualized', () => {
    it('onItemHighlighted receives the index and level of an item before it is mounted, and focus follows once it renders', async () => {
      const onHighlighted = vi.fn()
      const { user } = await render(<Windowed onHighlighted={onHighlighted} />)

      await openOn(user, 'big')
      await user.keyboard('{ArrowRight}')
      expect(item('row-1')).toHaveFocus()
      expect(queryItem('row-200')).toBe(null)

      await user.keyboard('{End}')
      const call = onHighlighted.mock.calls.find((entry) => entry[0] === 'row-200')!
      expect(call).toBeDefined()
      expect(call[1]).toMatchObject({ index: 199, level: 2, reason: 'keyboard' })
      expect(call[2]).toBe(false)
      await waitFor(() => {
        expect(item('row-200')).toHaveFocus()
      })
      expect(item('row-200')).toHaveAttribute('aria-posinset', '200')
      expect(item('row-200')).toHaveAttribute('aria-setsize', '200')
      expect(item('row-200')).toHaveAttribute('aria-level', '2')

      await user.keyboard('{Home}')
      await waitFor(() => {
        expect(item('row-1')).toHaveFocus()
      })
    })

    it('opening on a selected item that is not mounted asks for it with reason none', async () => {
      const onHighlighted = vi.fn()
      const { user } = await render(
        <Windowed onHighlighted={onHighlighted} rootProps={{ defaultValue: 'row-150' }} />,
      )

      await openPopup(user)
      await waitFor(() => {
        expect(item('row-150')).toHaveFocus()
      })
      const call = onHighlighted.mock.calls.find((entry) => entry[0] === 'row-150')!
      expect(call[1]).toMatchObject({ index: 149, level: 2, reason: 'none' })
      expect(call[2]).toBe(false)
    })
  })

  describe.skipIf(isJSDOM)('positioning', () => {
    it('re-positions the popup when a column is added and keeps it in the viewport', async () => {
      const { user } = await render(
        <div style={{ position: 'fixed', top: 0, right: 8 }}>
          <Location
            options={{
              positionerProps: { side: 'bottom', align: 'start' },
              columnsProps: { style: { display: 'flex' } },
              popupProps: { style: { padding: 0 } },
              itemProps: sized(Math.floor(window.innerWidth / 4)),
            }}
          />
        </div>,
      )

      await openOn(user)
      const positioner = screen.getByTestId('positioner')
      await waitFor(() => {
        expect(screen.getByTestId('popup').getBoundingClientRect().right).toBeLessThanOrEqual(
          window.innerWidth,
        )
      })
      const before = positioner.getBoundingClientRect().left

      await user.keyboard('{ArrowRight}')
      expect(shownColumns()).toEqual(['column-root', 'column-asia', 'column-japan'])
      await waitFor(() => {
        expect(positioner.getBoundingClientRect().left).toBeLessThan(before)
      })
      await waitFor(() => {
        expect(screen.getByTestId('popup').getBoundingClientRect().right).toBeLessThanOrEqual(
          window.innerWidth,
        )
      })
    })

    it('scrolls the highlighted item into view in a strip narrower than its columns', async () => {
      const { user } = await render(
        <Location
          options={{
            popupProps: { style: { width: 300, padding: 0 } },
            columnsProps: { style: { display: 'flex', overflowX: 'auto', width: 300 } },
            itemProps: sized(200),
          }}
        />,
      )

      await openOn(user)
      expect(tree().scrollLeft).toBe(0)
      await user.keyboard('{ArrowRight}{ArrowRight}')
      expect(item('tokyo')).toHaveFocus()
      await waitFor(() => {
        expect(tree().scrollLeft).toBeGreaterThan(0)
      })
      const strip = tree().getBoundingClientRect()
      const target = item('tokyo').getBoundingClientRect()
      expect(target.left).toBeGreaterThanOrEqual(strip.left - 1)
      expect(target.right).toBeLessThanOrEqual(strip.right + 1)
    })
  })

  describe('form and Field', () => {
    it('submits one hidden input per value with itemToStringValue', async () => {
      const first = await render(
        <form data-testid="form">
          <Location
            rootProps={{ name: 'city', defaultValue: 'tokyo', itemToStringValue: upperCase }}
          />
        </form>,
      )
      expect(entries(screen.getByTestId('form') as HTMLFormElement)).toEqual([['city', 'TOKYO']])
      first.unmount()

      await render(
        <form data-testid="form">
          <Location
            rootProps={{
              name: 'city',
              multiple: true,
              defaultValue: ['tokyo', 'paris'],
              itemToStringValue: upperCase,
            }}
          />
        </form>,
      )
      expect(entries(screen.getByTestId('form') as HTMLFormElement)).toEqual([
        ['city', 'TOKYO'],
        ['city', 'PARIS'],
      ])
    })

    it('submits an empty entry for an empty single value and none for an empty multiple value', async () => {
      const first = await render(
        <form data-testid="form">
          <Location rootProps={{ name: 'city' }} />
        </form>,
      )
      expect(entries(screen.getByTestId('form') as HTMLFormElement)).toEqual([['city', '']])
      first.unmount()

      await render(
        <form data-testid="form">
          <Location rootProps={{ name: 'city', multiple: true }} />
        </form>,
      )
      expect(entries(screen.getByTestId('form') as HTMLFormElement)).toEqual([])
    })

    it('submits the value in the cascadeValue form under cascade', async () => {
      await render(
        <form data-testid="form">
          <Location
            rootProps={{
              name: 'city',
              multiple: true,
              cascade: true,
              cascadeValue: 'parents',
              defaultValue: ['tokyo', 'osaka', 'kyoto'],
            }}
          />
        </form>,
      )
      expect(entries(screen.getByTestId('form') as HTMLFormElement)).toEqual([['city', 'japan']])
    })

    it('submits the new value after a choice', async () => {
      const { user } = await render(
        <form data-testid="form">
          <Location rootProps={{ name: 'city' }} />
        </form>,
      )

      await openOn(user)
      await user.keyboard('{End}{Enter}')
      expect(entries(screen.getByTestId('form') as HTMLFormElement)).toEqual([
        ['city', 'antarctica'],
      ])
    })

    it('passes form to the hidden inputs', async () => {
      await render(
        <div>
          <form data-testid="form" id="trip-form" />
          <Location rootProps={{ name: 'city', form: 'trip-form', defaultValue: 'paris' }} />
        </div>,
      )
      expect(entries(screen.getByTestId('form') as HTMLFormElement)).toEqual([['city', 'paris']])
    })

    it('required with nothing selected blocks submit, marks the Field invalid and focuses the Trigger', async () => {
      const onFormSubmit = vi.fn()
      const { user } = await render(
        <Form onFormSubmit={onFormSubmit}>
          <Location
            rootProps={{ required: true }}
            options={{ label: 'field', fieldProps: { name: 'city' } }}
          />
          <button type="submit">Submit</button>
        </Form>,
      )

      expect(trigger()).toHaveAttribute('aria-required', 'true')
      expect(trigger()).toHaveAttribute('data-required')
      await user.click(button('Submit'))
      expect(onFormSubmit).not.toHaveBeenCalled()
      expect(screen.getByTestId('field')).toHaveAttribute('data-invalid')
      expect(trigger()).toHaveAttribute('aria-invalid', 'true')
      await waitFor(() => {
        expect(trigger()).toHaveFocus()
      })

      await openOn(user)
      await user.keyboard('{ArrowRight}{ArrowRight}{Enter}')
      await user.click(button('Submit'))
      expect(onFormSubmit).toHaveBeenCalledTimes(1)
      expect(onFormSubmit.mock.calls[0][0]).toEqual({ city: 'tokyo' })
    })

    it('inline, required with nothing selected focuses the highlighted item', async () => {
      const onFormSubmit = vi.fn()
      const { user } = await render(
        <Form onFormSubmit={onFormSubmit}>
          <Field.Root name="city">
            <Inline rootProps={{ required: true }} />
          </Field.Root>
          <button type="submit">Submit</button>
        </Form>,
      )

      await user.click(button('Submit'))
      expect(onFormSubmit).not.toHaveBeenCalled()
      await waitFor(() => {
        expect(item('asia')).toHaveFocus()
      })
    })

    it('the Field validate receives the value', async () => {
      const validate = vi.fn((value: unknown) => (value === 'tokyo' ? 'Too busy' : null))
      const { user } = await render(
        <Location
          rootProps={{ multiple: false }}
          options={{ label: 'field', fieldProps: { validate, validationMode: 'onChange' } }}
        />,
      )

      await openOn(user)
      await user.keyboard('{ArrowRight}{ArrowRight}{Enter}')
      expect(validate).toHaveBeenCalled()
      expect(validate.mock.calls.at(-1)![0]).toBe('tokyo')
      expect(screen.getByTestId('field')).toHaveAttribute('data-invalid')
    })

    it('sets data-focused, data-filled, data-dirty and data-touched on the Field and the Trigger', async () => {
      const { user } = await render(<Location options={{ label: 'field' }} />)

      const field = screen.getByTestId('field')
      for (const name of ['data-focused', 'data-filled', 'data-dirty', 'data-touched']) {
        expect(field).not.toHaveAttribute(name)
      }
      await focus(trigger())
      expect(field).toHaveAttribute('data-focused')
      expect(trigger()).toHaveAttribute('data-focused')

      await user.keyboard('{Enter}')
      await waitFor(() => {
        expect(item('asia')).toHaveFocus()
      })
      await user.keyboard('{ArrowRight}{ArrowRight}{Enter}')
      await waitFor(() => {
        expect(trigger()).toHaveFocus()
      })
      expect(field).toHaveAttribute('data-filled')
      expect(field).toHaveAttribute('data-dirty')
      expect(trigger()).toHaveAttribute('data-filled')
      expect(trigger()).toHaveAttribute('data-dirty')

      await user.click(button('After'))
      expect(field).toHaveAttribute('data-touched')
      expect(field).not.toHaveAttribute('data-focused')
    })

    it('a press on Cascader.Label focuses the Trigger', async () => {
      const { user } = await render(<Location />)

      await user.click(screen.getByTestId('label'))
      expect(trigger()).toHaveFocus()
      expect(queryTree()).toBe(null)
    })

    it('a form reset restores defaultValue with reason form-reset', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <form data-testid="form">
          <Location rootProps={{ name: 'city', defaultValue: 'paris', onValueChange }} />
          <button type="reset">Reset</button>
        </form>,
      )

      await openOn(user, 'paris')
      await user.keyboard('{ArrowDown}{Enter}')
      expect(valueText()).toBe('Europe / France / Lyon')
      await user.click(button('Reset'))
      await settle()
      expect(valueText()).toBe('Europe / France / Paris')
      expect(entries(screen.getByTestId('form') as HTMLFormElement)).toEqual([['city', 'paris']])
      expect(values(onValueChange)).toEqual(['lyon', 'paris'])
      expect(details(onValueChange).reason).toBe('form-reset')
    })

    it('keeps the value when an ancestor calls preventDefault()', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <form data-testid="form">
          <Location rootProps={{ name: 'city', defaultValue: 'paris', onValueChange }} />
          <button type="reset">Reset</button>
        </form>,
      )

      await openOn(user, 'paris')
      await user.keyboard('{ArrowDown}{Enter}')
      expect(valueText()).toBe('Europe / France / Lyon')
      expect(await cancelledReset(() => user.click(button('Reset')))).toBe(1)
      expect(valueText()).toBe('Europe / France / Lyon')
      expect(entries(screen.getByTestId('form') as HTMLFormElement)).toEqual([['city', 'lyon']])
      expect(values(onValueChange)).toEqual(['lyon'])
    })

    it.each([
      { name: 'the Root', field: false },
      { name: 'a disabled Field', field: true },
    ])('disabled from $name: the Trigger is disabled and nothing opens it', async ({ field }) => {
      const onOpenChange = vi.fn()
      const { user } = await render(
        <Location
          rootProps={{ onOpenChange, ...(field ? {} : { disabled: true }) }}
          options={field ? { label: 'field', fieldProps: { disabled: true } } : {}}
        />,
      )

      expect(trigger()).toHaveAttribute('data-disabled')
      expect(trigger()).toBeDisabled()
      expect(screen.getByTestId('value')).toHaveAttribute('data-disabled')
      await user.click(trigger())
      await act(async () => {
        trigger().dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
      })
      await settle()
      expect(queryTree()).toBe(null)
      expect(onOpenChange).not.toHaveBeenCalled()
    })

    it('readOnly opens the popup but chooses nothing', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Location rootProps={{ readOnly: true, defaultValue: 'paris', onValueChange }} />,
      )

      expect(trigger()).toHaveAttribute('aria-readonly', 'true')
      expect(trigger()).toHaveAttribute('data-readonly')
      await openOn(user, 'paris')
      await user.keyboard('{ArrowDown}{Enter}')
      await user.click(item('paris'))
      await settle()
      expect(onValueChange).not.toHaveBeenCalled()
      expect(valueText()).toBe('Europe / France / Paris')
    })

    it('takes the Field name for the hidden input', async () => {
      await render(
        <form data-testid="form">
          <Location
            rootProps={{ defaultValue: 'paris' }}
            options={{ label: 'field', fieldProps: { name: 'city' } }}
          />
        </form>,
      )
      expect(entries(screen.getByTestId('form') as HTMLFormElement)).toEqual([['city', 'paris']])
    })

    it('Clear empties the value with reason clear-press', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Location rootProps={{ defaultValue: 'paris', onValueChange }} options={{ clear: true }} />,
      )

      await user.click(screen.getByTestId('clear'))
      expect(values(onValueChange)).toEqual([null])
      expect(details(onValueChange).reason).toBe('clear-press')
      expect(valueText()).toBe('Choose a city')
      expect(screen.queryByTestId('clear')).toBe(null)
    })

    it('Clear empties a multiple value to an empty array', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Location
          rootProps={{ multiple: true, defaultValue: ['paris'], onValueChange }}
          options={{ clear: true }}
        />,
      )

      await user.click(screen.getByTestId('clear'))
      expect(values(onValueChange)).toEqual([[]])
    })
  })

  describe('controlled state', () => {
    it('keeps a controlled value until the prop changes', async () => {
      const onValueChange = vi.fn()
      const { user, setProps } = await render(
        <Location rootProps={{ value: 'tokyo', onValueChange }} />,
      )

      expect(valueText()).toBe('Asia / Japan / Tokyo')
      await openOn(user, 'tokyo')
      await user.keyboard('{ArrowDown}{Enter}')
      expect(values(onValueChange)).toEqual(['osaka'])
      expect(valueText()).toBe('Asia / Japan / Tokyo')
      await setProps({ rootProps: { value: 'osaka', onValueChange } })
      expect(valueText()).toBe('Asia / Japan / Osaka')
    })

    it('compares object values with isItemEqualToValue', async () => {
      const cities = [
        { id: 'tokyo', label: 'Tokyo' },
        { id: 'osaka', label: 'Osaka' },
      ]
      await render(
        <Location
          rootProps={{
            items: cities,
            getItemChildren: () => undefined,
            itemToStringLabel: (city: { label: string }) => city.label,
            isItemEqualToValue: (city: { id: string }, value: { id: string }) =>
              city.id === value.id,
            defaultValue: { id: 'osaka', label: 'Osaka' },
            defaultOpen: true,
          }}
        />,
      )

      await screen.findByRole('tree')
      expect(valueText()).toBe('Osaka')
      expect(withAttribute('aria-selected', 'true')).toHaveLength(1)
    })

    it('a controlled open stays closed until the prop changes', async () => {
      const onOpenChange = vi.fn()
      const { user, setProps } = await render(
        <Location rootProps={{ open: false, onOpenChange }} />,
      )

      await user.click(trigger())
      expect(values(onOpenChange)).toEqual([true])
      await settle()
      expect(queryTree()).toBe(null)
      await setProps({ rootProps: { open: true, onOpenChange } })
      expect(await screen.findByRole('tree')).toBeInTheDocument()
    })

    it('shows the results of a controlled inputValue', async () => {
      const onInputValueChange = vi.fn()
      const { user } = await render(
        <Location
          rootProps={{ inputValue: 'japan', onInputValueChange }}
          options={{ input: true }}
        />,
      )

      await openWithInput(user)
      expect(input().value).toBe('japan')
      expect(itemsOf(screen.getByTestId('results'))).toEqual(['tokyo', 'osaka', 'kyoto'])
      await user.keyboard('x')
      expect(values(onInputValueChange)).toEqual(['japanx'])
      expect(input().value).toBe('japan')
    })

    it('highlightedValue sets the highlight and the open path, and onHighlightChange reports moves', async () => {
      const onHighlightChange = vi.fn()
      const { user } = await render(
        <Location rootProps={{ highlightedValue: 'tokyo', onHighlightChange }} />,
      )

      await openOn(user, 'tokyo')
      expect(shownColumns()).toEqual(['column-root', 'column-asia', 'column-japan'])
      expect(item('tokyo')).toHaveAttribute('data-highlighted')
      onHighlightChange.mockClear()
      await user.keyboard('{ArrowDown}')
      expect(values(onHighlightChange)).toEqual(['osaka'])
      expect(item('tokyo')).toHaveAttribute('data-highlighted')
      expect(item('tokyo')).toHaveFocus()
    })

    it('a highlightedValue change while focus is inside moves focus and the open path', async () => {
      const { user, setProps } = await render(
        <Location rootProps={{ highlightedValue: 'tokyo' }} />,
      )

      await openOn(user, 'tokyo')
      await setProps({ rootProps: { highlightedValue: 'paris' } })
      await waitFor(() => {
        expect(item('paris')).toHaveFocus()
      })
      expect(shownColumns()).toEqual(['column-root', 'column-europe', 'column-france'])
      expect(queryColumn('japan')).toBe(null)
    })

    it('a highlightedValue change while focus is outside moves the open path and no focus', async () => {
      const { setProps } = await render(<Inline rootProps={{ highlightedValue: 'tokyo' }} />)

      expect(shownColumns()).toEqual(['column-root', 'column-asia', 'column-japan'])
      await focus(button('After'))
      await setProps({ rootProps: { highlightedValue: 'paris' } })
      await settle()
      expect(shownColumns()).toEqual(['column-root', 'column-europe', 'column-france'])
      expect(item('paris')).toHaveAttribute('tabindex', '0')
      expect(button('After')).toHaveFocus()
    })

    it('reports each highlight move with onHighlightChange', async () => {
      const onHighlightChange = vi.fn()
      const { user } = await render(<Location rootProps={{ onHighlightChange }} />)

      await openOn(user)
      onHighlightChange.mockClear()
      await user.keyboard('{ArrowDown}{ArrowRight}{ArrowDown}{ArrowLeft}')
      expect(values(onHighlightChange)).toEqual(['europe', 'france', 'germany', 'europe'])
    })
  })

  describe('server rendering', () => {
    it('renders the Trigger with its role, value text and hidden input on the server; the label names it after hydration', async () => {
      const { container, hydrate } = await renderToString(
        <Location rootProps={{ name: 'city', defaultValue: 'tokyo' }} />,
      )

      const markupTrigger = () => container.querySelector('[data-testid="trigger"]') as HTMLElement
      expect(markupTrigger()).toHaveAttribute('role', 'combobox')
      expect(markupTrigger()).toHaveAttribute('aria-haspopup', 'tree')
      expect(markupTrigger()).toHaveAttribute('aria-expanded', 'false')
      expect(container.querySelector('[data-testid="value"]')!.textContent).toBe(
        'Asia / Japan / Tokyo',
      )
      const hidden = container.querySelector('input[name="city"]') as HTMLInputElement
      expect(hidden.value).toBe('tokyo')
      expect(container.querySelector('[role="tree"]')).toBe(null)
      await hydrate()
      const labelId = container.querySelector('[data-testid="label"]')!.id
      expect(markupTrigger().getAttribute('aria-labelledby')?.split(' ')).toContain(labelId)
    })

    it('renders the open path of defaultValue in an inline column view on the server', async () => {
      const { container } = await renderToString(<Inline rootProps={{ defaultValue: 'tokyo' }} />)

      const testIds = Array.from(container.querySelector('[role="tree"]')!.children).map(
        (element) => element.getAttribute('data-testid'),
      )
      expect(testIds).toEqual(['column-root', 'column-asia', 'column-japan'])
      expect(container.querySelector('[data-testid="item-tokyo"]')).toHaveAttribute(
        'aria-selected',
        'true',
      )
    })

    it('defaultOpen renders the open path of defaultValue after hydration', async () => {
      const { hydrate } = await renderToString(
        <Location rootProps={{ defaultOpen: true, defaultValue: 'tokyo' }} />,
      )

      await hydrate()
      await screen.findByRole('tree')
      expect(shownColumns()).toEqual(['column-root', 'column-asia', 'column-japan'])
      expect(item('tokyo')).toHaveAttribute('data-highlighted')
    })
  })

  describe('reasons and details', () => {
    it.each([
      { reason: 'trigger-press', run: async (user: any) => user.click(trigger()) },
      {
        reason: 'list-navigation',
        run: async (user: any) => {
          await focus(trigger())
          await user.keyboard('{ArrowDown}')
        },
      },
    ])('opens with reason $reason', async ({ reason, run }) => {
      const onOpenChange = vi.fn()
      const { user } = await render(<Location rootProps={{ onOpenChange }} />)

      await run(user)
      await screen.findByRole('tree')
      expect(values(onOpenChange)).toEqual([true])
      expect(details(onOpenChange).reason).toBe(reason)
    })

    it.each([
      { reason: 'escape-key', run: async (user: any) => user.keyboard('{Escape}') },
      { reason: 'focus-out', run: async (user: any) => user.keyboard('{Tab}') },
      { reason: 'outside-press', run: async (user: any) => user.click(document.body) },
      { reason: 'item-press', run: async (user: any) => user.click(item('antarctica')) },
    ])('closes with reason $reason', async ({ reason, run }) => {
      const onOpenChange = vi.fn()
      const { user } = await render(<Location rootProps={{ onOpenChange }} />)

      await openOn(user)
      await run(user)
      await closed()
      expect(values(onOpenChange)).toEqual([true, false])
      expect(details(onOpenChange).reason).toBe(reason)
    })

    it('actionsRef.close() closes the popup with reason imperative-action', async () => {
      const onOpenChange = vi.fn()
      const actionsRef = React.createRef<any>()
      const { user } = await render(<Location rootProps={{ onOpenChange, actionsRef }} />)

      await openOn(user)
      await act(async () => {
        actionsRef.current.close()
      })
      await closed()
      expect(details(onOpenChange).reason).toBe('imperative-action')
    })

    it('onValueChange receives the event and isCanceled false', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Location rootProps={{ onValueChange }} />)

      await openOn(user)
      await user.keyboard('{End}{Enter}')
      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(details(onValueChange).event).toBeInstanceOf(KeyboardEvent)
      expect(details(onValueChange).isCanceled).toBe(false)
    })

    it('cancel() in onValueChange keeps the value', async () => {
      const onValueChange = vi.fn((_value: unknown, eventDetails: any) => eventDetails.cancel())
      const { user } = await render(<Location rootProps={{ onValueChange }} />)

      await openOn(user)
      await user.keyboard('{End}{Enter}')
      expect(onValueChange).toHaveBeenCalledTimes(1)
      await settle()
      expect(valueText()).toBe('Choose a city')
    })

    it('cancel() in onOpenChange keeps the popup closed', async () => {
      const onOpenChange = vi.fn((_open: boolean, eventDetails: any) => eventDetails.cancel())
      const { user } = await render(<Location rootProps={{ onOpenChange }} />)

      await user.click(trigger())
      await settle()
      expect(onOpenChange).toHaveBeenCalledTimes(1)
      expect(queryTree()).toBe(null)
      expect(trigger()).toHaveAttribute('aria-expanded', 'false')
    })

    it('cancel() in onInputValueChange keeps the query', async () => {
      const onInputValueChange = vi.fn((_value: string, eventDetails: any) => eventDetails.cancel())
      const { user } = await render(
        <Location rootProps={{ onInputValueChange }} options={{ input: true }} />,
      )

      await openWithInput(user)
      await user.keyboard('j')
      expect(onInputValueChange).toHaveBeenCalledTimes(1)
      expect(input().value).toBe('')
      expect(shownColumns()).toEqual(['column-root', 'column-asia'])
    })
  })

  describe('development warnings', () => {
    it('does not warn for a labelled cascader', async () => {
      await expect(async () => {
        await render(<Location rootProps={{ defaultOpen: true, defaultValue: 'tokyo' }} />)
        await wait(20)
      }).not.toWarnDev()
    })

    it('warns for a Cascader.Item whose value is not in its column', async () => {
      await expect(async () => {
        await render(
          <Cascader.Root {...DATA} defaultOpen>
            <Cascader.Trigger aria-label="Location" />
            <Cascader.Portal>
              <Cascader.Positioner>
                <Cascader.Popup>
                  <Cascader.Columns>
                    {(entry: any) => (
                      <Cascader.Column key={entry.level} column={entry}>
                        {entry.items.map((value: string) => (
                          <Cascader.Item key={value} value={value} />
                        ))}
                        {entry.level === 1 ? <Cascader.Item value="atlantis" /> : null}
                      </Cascader.Column>
                    )}
                  </Cascader.Columns>
                </Cascader.Popup>
              </Cascader.Positioner>
            </Cascader.Portal>
          </Cascader.Root>,
        )
        await wait(20)
      }).toWarnDev('Item')
    })

    it('warns for a part outside a Root', async () => {
      await expect(async () => {
        await render(<Cascader.Value />)
        await wait(20)
      }).toWarnDev('Root')
    })

    it('warns for inline Columns without a name', async () => {
      await expect(async () => {
        await render(<Inline options={{ named: false }} />)
        await wait(20)
      }).toWarnDev('Columns')
    })

    it('does not warn for inline Columns named by aria-label', async () => {
      await expect(async () => {
        await render(
          <Inline options={{ named: false, columnsProps: { 'aria-label': 'Location' } }} />,
        )
        await wait(20)
      }).not.toWarnDev()
    })

    it('warns for virtualized without onItemHighlighted', async () => {
      await expect(async () => {
        await render(
          <Cascader.Root {...DATA} virtualized>
            <Cascader.Columns aria-label="Location">{renderColumns()}</Cascader.Columns>
          </Cascader.Root>,
        )
        await wait(20)
      }).toWarnDev('onItemHighlighted')
    })
  })
})
