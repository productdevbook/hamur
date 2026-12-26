import { describe, expect, it, onTestFinished, vi } from 'vitest'
import { GridList } from '@base-ui/react/grid-list'
import { Menu } from '@base-ui/react/menu'
import { ContextMenu } from '@base-ui/react/context-menu'
import { DirectionProvider } from '@base-ui/react/direction-provider'
import { createRenderer, isJSDOM } from '#test-utils'
import { act, fireEvent, screen, waitFor } from '@mui/internal-test-utils'
import {
  FILES,
  MANY,
  WINDOW,
  Files,
  Grouped,
  Reorderable,
  Windowed,
  announced,
  button,
  cells,
  content,
  dragOver,
  dragRow,
  focus,
  grid,
  handle,
  indicator,
  labelOf,
  more,
  queryRow,
  renderRows,
  row,
  rows,
  selected,
  settle,
  share,
  sorted,
  startDrag,
  status,
  text,
  wait,
  withAttribute,
} from './fixtures'

/**
 * The behavior tests of Grid List. Upstream has no grid list, so this file is the spec
 * (`docs/design/log/grid-list.md`: the 40 decisions, the API and the neutral suite plan, on top of
 * `grid-list-research.md`): it is written once in the neutral form and runs on every adapter and on
 * the React mirror.
 *
 * Rows are found by `data-testid` (`row-<value>`), so a broken accessible name fails its own test
 * only. Tests that need layout (measured columns, drop positions) run in a browser only; the jsdom
 * tests of the wrapped layout pass `columns`.
 */

/** Eight cells in three columns: c0 c1 c2 / c3 c4 c5 / c6 c7. */
const EIGHT = cells(8)

const ESCAPE_PREVENTED = {
  report: (
    <button
      type="button"
      data-testid="guarded-report"
      onKeyDown={(event: KeyboardEvent) => {
        if (event.key === 'Escape') {
          event.preventDefault()
        }
      }}
    >
      Guarded
    </button>
  ),
}

const link = (onClick: (event: Event) => void) => ({
  report: (
    <a href="#report" onClick={onClick}>
      Open
    </a>
  ),
})

describe('<GridList />', () => {
  const { render, renderToString } = createRenderer()

  describe('roles and ARIA', () => {
    it('renders a grid of rows, each with one gridcell as its only element child', async () => {
      await render(<Files options={{ controls: true }} />)

      expect(grid()).toHaveAttribute('role', 'grid')
      expect(rows()).toEqual([...FILES])
      FILES.forEach((value) => {
        expect(row(value)).toHaveAttribute('role', 'row')
        expect(row(value).children).toHaveLength(1)
        expect(row(value).firstElementChild).toBe(content(value))
        expect(content(value)).toHaveAttribute('role', 'gridcell')
      })
    })

    it('names a row by its ItemText only, not by its buttons', async () => {
      await render(<Files options={{ controls: true }} />)

      expect(row('report').getAttribute('aria-labelledby')).toBe(text('report').id)
      expect(screen.getByRole('row', { name: 'Report.pdf' })).toBe(row('report'))
    })

    it('describes a row by its ItemDescription', async () => {
      await render(<Files options={{ description: true }} />)

      const description = screen.getByTestId('description-report')
      expect(row('report').getAttribute('aria-describedby')).toBe(description.id)
      expect(screen.getByRole('row', { description: '2 MB, edited today' })).toBe(row('report'))
      expect(row('notes')).not.toHaveAttribute('aria-describedby')
    })

    it.each([
      { name: 'selectable and multiple', selectable: true, multiple: true, expected: 'true' },
      { name: 'multiple only', selectable: false, multiple: true, expected: null },
      { name: 'selectable only', selectable: true, multiple: false, expected: null },
    ])(
      'aria-multiselectable is $expected when $name',
      async ({ selectable, multiple, expected }) => {
        await render(<Files rootProps={{ selectable, multiple }} />)

        expect(grid().getAttribute('aria-multiselectable')).toBe(expected)
      },
    )

    it('sets aria-selected to true or false on every selectable row', async () => {
      await render(<Files rootProps={{ selectable: true, defaultValue: 'notes' }} />)

      expect(row('notes')).toHaveAttribute('aria-selected', 'true')
      FILES.filter((value) => value !== 'notes').forEach((value) => {
        expect(row(value)).toHaveAttribute('aria-selected', 'false')
      })
    })

    it('sets no aria-selected when the list is not selectable, even on a row with selectable', async () => {
      await render(<Files options={{ itemProps: { report: { selectable: true } } }} />)

      screen.getAllByRole('row').forEach((element) => {
        expect(element).not.toHaveAttribute('aria-selected')
      })
    })

    it('sets no aria-selected on a row with selectable={false}', async () => {
      await render(
        <Files
          rootProps={{ selectable: true }}
          options={{ itemProps: { notes: { selectable: false } } }}
        />,
      )

      expect(row('notes')).not.toHaveAttribute('aria-selected')
      expect(row('report')).toHaveAttribute('aria-selected', 'false')
    })

    it.each([
      { name: 'a vertical list', rootProps: {} },
      { name: 'a horizontal list', rootProps: { orientation: 'horizontal' } },
      { name: 'a wrapped layout', rootProps: { layout: 'grid', columns: 3 } },
    ])(
      'never sets aria-orientation, aria-readonly, aria-required, aria-invalid or tabindex on the grid of $name',
      async ({ rootProps }) => {
        await render(<Files rootProps={{ selectable: true, multiple: true, ...rootProps }} />)

        expect(grid()).not.toHaveAttribute('aria-orientation')
        expect(grid()).not.toHaveAttribute('aria-readonly')
        expect(grid()).not.toHaveAttribute('aria-required')
        expect(grid()).not.toHaveAttribute('aria-invalid')
        expect(grid()).not.toHaveAttribute('tabindex')
      },
    )

    it('never sets aria-posinset, aria-setsize, aria-level or aria-expanded on a row', async () => {
      await render(<Files rootProps={{ selectable: true }} />)

      screen.getAllByRole('row').forEach((element) => {
        expect(element).not.toHaveAttribute('aria-posinset')
        expect(element).not.toHaveAttribute('aria-setsize')
        expect(element).not.toHaveAttribute('aria-level')
        expect(element).not.toHaveAttribute('aria-expanded')
      })
    })

    it('sets aria-disabled on a disabled row and on a disabled root', async () => {
      const { setProps } = await render(<Files options={{ disabled: ['notes'] }} />)

      expect(row('notes')).toHaveAttribute('aria-disabled', 'true')
      expect(row('report')).not.toHaveAttribute('aria-disabled')
      expect(grid()).not.toHaveAttribute('aria-disabled')

      await setProps({ rootProps: { disabled: true } })
      expect(grid()).toHaveAttribute('aria-disabled', 'true')
    })

    it('renders a group as a rowgroup labelled by its GroupLabel', async () => {
      await render(<Grouped />)

      const group = screen.getByTestId('group-documents')
      expect(group).toHaveAttribute('role', 'rowgroup')
      expect(group.getAttribute('aria-labelledby')).toBe(screen.getByTestId('label-documents').id)
      expect(screen.getByTestId('label-documents').id).not.toBe('')
      expect(group).toContainElement(row('notes'))
    })

    it('hides the GroupLabel from assistive technology', async () => {
      await render(<Grouped />)

      expect(screen.getByTestId('label-documents')).toHaveAttribute('aria-hidden', 'true')
    })

    it("renders the status region as the root's next sibling with role status", async () => {
      await render(<Files />)

      expect(status()).toHaveAttribute('role', 'status')
      expect(status()).toHaveAttribute('aria-live', 'polite')
      expect(status()).toHaveAttribute('aria-atomic', 'true')
      expect(grid().querySelector('[role="status"]')).toBe(null)
      expect(status().parentElement).toBe(screen.getByTestId('container'))
    })
  })

  describe('data attributes', () => {
    it('sets data-layout and data-orientation on the root', async () => {
      const { setProps } = await render(<Files />)

      expect(grid()).toHaveAttribute('data-layout', 'list')
      expect(grid()).toHaveAttribute('data-orientation', 'vertical')
      await setProps({ rootProps: { orientation: 'horizontal' } })
      expect(grid()).toHaveAttribute('data-orientation', 'horizontal')
      await setProps({ rootProps: { layout: 'grid', columns: 3 } })
      expect(grid()).toHaveAttribute('data-layout', 'grid')
    })

    it('sets data-selectable, data-multiple and data-disabled on the root', async () => {
      const { setProps } = await render(<Files />)

      expect(grid()).not.toHaveAttribute('data-selectable')
      expect(grid()).not.toHaveAttribute('data-multiple')
      expect(grid()).not.toHaveAttribute('data-disabled')
      await setProps({ rootProps: { selectable: true, multiple: true, disabled: true } })
      expect(grid()).toHaveAttribute('data-selectable')
      expect(grid()).toHaveAttribute('data-multiple')
      expect(grid()).toHaveAttribute('data-disabled')
    })

    it('sets data-selected, data-highlighted and data-disabled on the row and its content', async () => {
      const { user } = await render(
        <Files
          rootProps={{ selectable: true, defaultValue: 'photo' }}
          options={{ disabled: ['notes'] }}
        />,
      )

      expect(row('photo')).toHaveAttribute('data-selected')
      expect(content('photo')).toHaveAttribute('data-selected')
      expect(row('report')).not.toHaveAttribute('data-selected')
      expect(row('notes')).toHaveAttribute('data-disabled')
      expect(content('notes')).toHaveAttribute('data-disabled')
      expect(row('report')).not.toHaveAttribute('data-disabled')

      expect(row('photo')).not.toHaveAttribute('data-highlighted')
      await user.tab()
      expect(row('photo')).toHaveFocus()
      expect(row('photo')).toHaveAttribute('data-highlighted')
      expect(content('photo')).toHaveAttribute('data-highlighted')
      await user.keyboard('{ArrowDown}')
      expect(row('photo')).not.toHaveAttribute('data-highlighted')
      expect(row('budget')).toHaveAttribute('data-highlighted')
    })

    it('sets data-highlighted on a row while a control inside it has focus', async () => {
      const { user } = await render(<Files options={{ controls: true }} />)

      expect(row('notes')).not.toHaveAttribute('data-highlighted')
      await user.click(share('notes'))
      expect(share('notes')).toHaveFocus()
      expect(row('notes')).toHaveAttribute('data-highlighted')
      expect(content('notes')).toHaveAttribute('data-highlighted')
      expect(row('report')).not.toHaveAttribute('data-highlighted')
    })

    it('sets data-empty on the root only while it has no rows', async () => {
      const { setProps } = await render(<Files rows={[]} />)

      expect(grid()).toHaveAttribute('data-empty')
      await setProps({ rows: ['report'] })
      expect(grid()).not.toHaveAttribute('data-empty')
    })
  })

  describe('focus and the tab stop', () => {
    it('has exactly one row with tabindex="0"', async () => {
      await render(<Files />)

      expect(withAttribute('tabindex', '0')).toEqual(['report'])
      expect(withAttribute('tabindex', '-1')).toEqual(['notes', 'photo', 'budget', 'slides'])
    })

    it('makes the first selected row the tab stop', async () => {
      const { user } = await render(
        <Files
          rootProps={{ selectable: true, multiple: true, defaultValue: ['budget', 'notes'] }}
        />,
      )

      expect(withAttribute('tabindex', '0')).toEqual(['notes'])
      await user.tab()
      expect(row('notes')).toHaveFocus()
    })

    it('makes the first row the tab stop when nothing is selected', async () => {
      const { user } = await render(<Files rootProps={{ selectable: true }} />)

      expect(withAttribute('tabindex', '0')).toEqual(['report'])
      await user.tab()
      expect(row('report')).toHaveFocus()
    })

    it('does not focus on mount', async () => {
      await render(<Files rootProps={{ selectable: true, defaultValue: 'photo' }} />)

      expect(document.body).toHaveFocus()
    })

    it('remembers the last focused row', async () => {
      const { user } = await render(<Files />)

      await user.tab()
      await user.keyboard('{ArrowDown}{ArrowDown}')
      expect(row('photo')).toHaveFocus()
      await user.tab()
      expect(button('After')).toHaveFocus()
      expect(withAttribute('tabindex', '0')).toEqual(['photo'])
      await user.tab({ shift: true })
      expect(row('photo')).toHaveFocus()
    })

    it('makes a row the tab stop when a control inside it is clicked', async () => {
      const { user } = await render(<Files options={{ controls: true }} />)

      expect(row('photo')).toHaveAttribute('tabindex', '-1')
      await user.click(share('photo'))
      expect(row('photo')).toHaveAttribute('tabindex', '0')
      expect(row('report')).toHaveAttribute('tabindex', '-1')
      await user.click(button('After'))
      await user.tab({ shift: true })
      expect(row('photo')).toHaveFocus()
    })

    it('moves focus to the next row when the focused row is removed', async () => {
      const { user, setProps } = await render(<Files />)

      await user.tab()
      await user.keyboard('{ArrowDown}')
      expect(row('notes')).toHaveFocus()
      await setProps({ rows: ['report', 'photo', 'budget', 'slides'] })
      expect(queryRow('notes')).toBe(null)
      await waitFor(() => {
        expect(row('photo')).toHaveFocus()
      })
      expect(withAttribute('tabindex', '0')).toEqual(['photo'])
    })

    it('moves focus to the previous row when the last row is removed', async () => {
      const { user, setProps } = await render(<Files />)

      await user.tab()
      await user.keyboard('{End}')
      expect(row('slides')).toHaveFocus()
      await setProps({ rows: ['report', 'notes', 'photo', 'budget'] })
      await waitFor(() => {
        expect(row('budget')).toHaveFocus()
      })
      expect(withAttribute('tabindex', '0')).toEqual(['budget'])
    })

    it('focuses the first row when rows arrive while Empty holds focus', async () => {
      const empty = (
        <GridList.Empty data-testid="empty">
          <button type="button">Add a file</button>
        </GridList.Empty>
      )
      const { user, setProps } = await render(<Files rows={[]} empty={empty} />)

      await user.tab()
      expect(button('Add a file')).toHaveFocus()
      await setProps({ rows: ['report', 'notes'], empty })
      await waitFor(() => {
        expect(row('report')).toHaveFocus()
      })
    })

    it('leaves every row out of the tab sequence when the root is disabled, controls included', async () => {
      const { user } = await render(
        <Files rootProps={{ disabled: true }} options={{ controls: true }} />,
      )

      FILES.forEach((value) => {
        expect(row(value)).not.toHaveAttribute('tabindex')
      })
      await user.tab()
      expect(button('After')).toHaveFocus()
    })

    it('lets a disabled row be the tab stop', async () => {
      const { user } = await render(<Files options={{ disabled: ['report'] }} />)

      expect(withAttribute('tabindex', '0')).toEqual(['report'])
      await user.tab()
      expect(row('report')).toHaveFocus()
    })

    it('reports the current row with onHighlightChange, and null when focus leaves', async () => {
      const onHighlightChange = vi.fn()
      const { user } = await render(
        <Files rootProps={{ onHighlightChange }} options={{ controls: true }} />,
      )

      await user.tab()
      expect(onHighlightChange).toHaveBeenLastCalledWith('report')
      await user.keyboard('{ArrowDown}')
      expect(onHighlightChange).toHaveBeenLastCalledWith('notes')
      await user.click(share('photo'))
      expect(onHighlightChange).toHaveBeenLastCalledWith('photo')
      await user.click(button('After'))
      expect(onHighlightChange).toHaveBeenLastCalledWith(null)
    })

    it('moves focus to highlightedValue only while focus is inside the list', async () => {
      const { user, setProps } = await render(<Files rootProps={{ highlightedValue: 'report' }} />)

      await setProps({ rootProps: { highlightedValue: 'budget' } })
      expect(row('budget')).not.toHaveFocus()
      expect(document.body).toHaveFocus()

      await user.tab()
      await setProps({ rootProps: { highlightedValue: 'photo' } })
      await waitFor(() => {
        expect(row('photo')).toHaveFocus()
      })
    })
  })

  describe('Tab', () => {
    it('Tab from a row focuses its first control', async () => {
      const { user } = await render(<Files before options={{ controls: true }} />)

      await user.tab()
      await user.tab()
      expect(row('report')).toHaveFocus()
      await user.tab()
      expect(share('report')).toHaveFocus()
    })

    it('Tab from the last control of a row leaves the list', async () => {
      const { user } = await render(<Files options={{ controls: true }} />)

      await user.click(more('report'))
      expect(more('report')).toHaveFocus()
      await user.tab()
      expect(button('After')).toHaveFocus()
    })

    it('Tab from a row without controls leaves the list', async () => {
      const { user } = await render(<Files options={{ controls: ['notes'] }} />)

      await user.tab()
      expect(row('report')).toHaveFocus()
      await user.tab()
      expect(button('After')).toHaveFocus()
    })

    it('Shift+Tab from a control focuses the previous control', async () => {
      const { user } = await render(<Files options={{ controls: true }} />)

      await user.click(more('notes'))
      await user.tab({ shift: true })
      expect(share('notes')).toHaveFocus()
    })

    it('Shift+Tab from the first control focuses the row', async () => {
      const { user } = await render(<Files options={{ controls: true }} />)

      await user.click(share('notes'))
      await user.tab({ shift: true })
      expect(row('notes')).toHaveFocus()
    })

    it('Shift+Tab from a row leaves the list', async () => {
      const { user } = await render(<Files before options={{ controls: true }} />)

      await user.click(share('notes'))
      await user.tab({ shift: true })
      expect(row('notes')).toHaveFocus()
      await user.tab({ shift: true })
      expect(button('Before')).toHaveFocus()
    })

    it('never reaches the controls of another row', async () => {
      const { user } = await render(<Files options={{ controls: true }} />)

      await user.tab()
      await user.keyboard('{ArrowDown}')
      expect(row('notes')).toHaveFocus()
      await user.tab()
      expect(share('notes')).toHaveFocus()
      await user.tab()
      expect(more('notes')).toHaveFocus()
      await user.tab()
      expect(button('After')).toHaveFocus()
    })

    it('Tab into the list lands on the tab stop row', async () => {
      const { user } = await render(
        <Files
          before
          rootProps={{ selectable: true, defaultValue: 'photo' }}
          options={{ controls: true }}
        />,
      )

      await user.tab()
      expect(button('Before')).toHaveFocus()
      await user.tab()
      expect(row('photo')).toHaveFocus()
    })

    it("Shift+Tab into the list lands on the tab stop row and not on the last row's button", async () => {
      const { user } = await render(
        <Files
          rootProps={{ selectable: true, defaultValue: 'photo' }}
          options={{ controls: true }}
        />,
      )

      await user.click(button('After'))
      await user.tab({ shift: true })
      expect(row('photo')).toHaveFocus()
      expect(more('slides')).not.toHaveFocus()
    })

    it('Tab from a disabled row or its control leaves the list', async () => {
      const { user } = await render(<Files options={{ controls: true, disabled: ['report'] }} />)

      await user.tab()
      expect(row('report')).toHaveFocus()
      await user.tab()
      expect(button('After')).toHaveFocus()

      await focus(share('report'))
      await user.tab()
      expect(button('After')).toHaveFocus()
    })

    it.each([
      { name: 'Ctrl+Tab', init: { key: 'Tab', ctrlKey: true } },
      { name: 'Alt+Tab', init: { key: 'Tab', altKey: true } },
    ])('does not prevent $name, which it does not handle', async ({ init }) => {
      const { user } = await render(<Files options={{ controls: true }} />)

      await user.tab()
      expect(row('report')).toHaveFocus()
      expect(await fireEvent.keyDown(row('report'), init)).toBe(true)
      expect(row('report')).toHaveFocus()
    })
  })

  describe('keyboard navigation', () => {
    it('Down and Up move between rows', async () => {
      const { user } = await render(<Files />)

      await user.tab()
      await user.keyboard('{ArrowDown}')
      expect(row('notes')).toHaveFocus()
      await user.keyboard('{ArrowDown}')
      expect(row('photo')).toHaveFocus()
      await user.keyboard('{ArrowUp}')
      expect(row('notes')).toHaveFocus()
    })

    it('stops at the ends without loopFocus', async () => {
      const { user } = await render(<Files />)

      await user.tab()
      await user.keyboard('{ArrowUp}')
      expect(row('report')).toHaveFocus()
      await user.keyboard('{End}{ArrowDown}')
      expect(row('slides')).toHaveFocus()
    })

    it('wraps at the ends with loopFocus', async () => {
      const { user } = await render(<Files rootProps={{ loopFocus: true }} />)

      await user.tab()
      await user.keyboard('{ArrowUp}')
      expect(row('slides')).toHaveFocus()
      await user.keyboard('{ArrowDown}')
      expect(row('report')).toHaveFocus()
    })

    it('reads moved siblings before the observer runs', async () => {
      const { user } = await render(<Files />)
      await user.tab()
      const current = row('report')
      expect(current).toHaveFocus()
      await act(async () => {
        row('notes').before(row('photo'))
        current.dispatchEvent(
          new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true }),
        )
      })
      expect(row('photo')).toHaveFocus()
    })

    it('follows keyed rows reordered below focus', async () => {
      const { user, setProps } = await render(<Files />)

      await user.tab()
      await user.keyboard('{ArrowDown}{ArrowUp}')
      expect(row('report')).toHaveFocus()
      await setProps({ rows: ['report', 'photo', 'notes', 'budget', 'slides'] })
      await user.keyboard('{ArrowDown}')
      expect(row('photo')).toHaveFocus()
    })

    it('lands on disabled rows', async () => {
      const { user } = await render(<Files options={{ disabled: ['notes'] }} />)

      await user.tab()
      await user.keyboard('{ArrowDown}')
      expect(row('notes')).toHaveFocus()
    })

    it.each([
      { name: 'Home and End', first: '{Home}', last: '{End}' },
      {
        name: 'Ctrl+Home and Ctrl+End',
        first: '{Control>}{Home}{/Control}',
        last: '{Control>}{End}{/Control}',
      },
    ])('$name go to the first and the last row', async ({ first, last }) => {
      const { user } = await render(<Files />)

      await user.tab()
      await user.keyboard('{ArrowDown}')
      await user.keyboard(last)
      expect(row('slides')).toHaveFocus()
      await user.keyboard('{ArrowUp}')
      await user.keyboard(first)
      expect(row('report')).toHaveFocus()
    })

    it('Page Down and Page Up move ten rows and clamp at the ends', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Files rows={cells(25)} rootProps={{ selectable: true, onValueChange }} />,
      )

      await user.tab()
      await user.keyboard('{PageDown}')
      expect(row('c10')).toHaveFocus()
      await user.keyboard('{PageDown}{PageDown}')
      expect(row('c24')).toHaveFocus()
      await user.keyboard('{PageUp}')
      expect(row('c14')).toHaveFocus()
      await user.keyboard('{PageUp}{PageUp}')
      expect(row('c0')).toHaveFocus()
      expect(onValueChange).not.toHaveBeenCalled()
    })

    it.each([
      { key: 'ArrowDown' },
      { key: 'ArrowUp' },
      { key: 'Home' },
      { key: 'End' },
      { key: 'PageDown' },
      { key: 'PageUp' },
    ])('prevents the default of $key, which it handles', async ({ key }) => {
      const { user } = await render(<Files />)

      await user.tab()
      await user.keyboard('{ArrowDown}{ArrowDown}')
      expect(row('photo')).toHaveFocus()
      expect(await fireEvent.keyDown(row('photo'), { key })).toBe(false)
      expect(row('photo')).not.toHaveFocus()
    })

    it.each([
      { name: 'Alt+ArrowDown', init: { key: 'ArrowDown', altKey: true } },
      { name: 'Alt+ArrowUp', init: { key: 'ArrowUp', altKey: true } },
      { name: 'Alt+End', init: { key: 'End', altKey: true } },
    ])('passes $name, a key with an extra modifier, through', async ({ init }) => {
      const { user } = await render(<Files />)

      await user.tab()
      await user.keyboard('{ArrowDown}')
      expect(await fireEvent.keyDown(row('notes'), init)).toBe(true)
      expect(row('notes')).toHaveFocus()
    })

    it('does not prevent Escape on a row outside a move, and changes nothing', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Files
          rootProps={{ selectable: true, multiple: true, defaultValue: ['report'], onValueChange }}
        />,
      )

      await user.tab()
      expect(row('report')).toHaveFocus()
      expect(await fireEvent.keyDown(row('report'), { key: 'Escape' })).toBe(true)
      expect(row('report')).toHaveFocus()
      expect(selected()).toEqual(['report'])
      expect(onValueChange).not.toHaveBeenCalled()
    })
  })

  describe('controls by keyboard', () => {
    it('Right from a row focuses its first control', async () => {
      const { user } = await render(<Files options={{ controls: true }} />)

      await user.tab()
      await user.keyboard('{ArrowRight}')
      expect(share('report')).toHaveFocus()
    })

    it('Right moves through the controls and stops at the last', async () => {
      const { user } = await render(<Files options={{ controls: true }} />)

      await user.tab()
      await user.keyboard('{ArrowRight}{ArrowRight}')
      expect(more('report')).toHaveFocus()
      await user.keyboard('{ArrowRight}')
      expect(more('report')).toHaveFocus()
    })

    it('Left moves to the previous control, and from the first control to the row', async () => {
      const { user } = await render(<Files options={{ controls: true }} />)

      await user.click(more('notes'))
      await user.keyboard('{ArrowLeft}')
      expect(share('notes')).toHaveFocus()
      await user.keyboard('{ArrowLeft}')
      expect(row('notes')).toHaveFocus()
    })

    it('Left on a row does nothing', async () => {
      const { user } = await render(<Files options={{ controls: true }} />)

      await user.tab()
      await user.keyboard('{ArrowDown}{ArrowLeft}')
      expect(row('notes')).toHaveFocus()
    })

    it('swaps Right and Left in RTL', async () => {
      const { user } = await render(
        <DirectionProvider direction="rtl">
          <Files options={{ controls: true }} />
        </DirectionProvider>,
      )

      await user.tab()
      await user.keyboard('{ArrowRight}')
      expect(row('report')).toHaveFocus()
      await user.keyboard('{ArrowLeft}')
      expect(share('report')).toHaveFocus()
      await user.keyboard('{ArrowRight}')
      expect(row('report')).toHaveFocus()
    })

    it('Down and Up from a button move to the next and the previous row', async () => {
      const { user } = await render(<Files options={{ controls: true }} />)

      await user.click(share('notes'))
      await user.keyboard('{ArrowDown}')
      expect(row('photo')).toHaveFocus()
      await user.click(more('notes'))
      await user.keyboard('{ArrowUp}')
      expect(row('report')).toHaveFocus()
    })

    it('F2 moves from the row to its first control and back', async () => {
      const { user } = await render(<Files options={{ controls: true }} />)

      await user.tab()
      await user.keyboard('{F2}')
      expect(share('report')).toHaveFocus()
      await user.keyboard('{ArrowRight}')
      expect(more('report')).toHaveFocus()
      await user.keyboard('{F2}')
      expect(row('report')).toHaveFocus()
    })

    it('Escape from a control focuses its row', async () => {
      const { user } = await render(<Files options={{ controls: true }} />)

      await user.click(more('photo'))
      await user.keyboard('{Escape}')
      expect(row('photo')).toHaveFocus()
    })

    it('leaves Escape to the composing text field', async () => {
      const { user } = await render(
        <Files options={{ extra: { photo: <input aria-label="Rename" /> } }} />,
      )
      const input = screen.getByRole('textbox', { name: 'Rename' })
      await user.click(input)
      await fireEvent.keyDown(input, { key: 'Escape', isComposing: true })
      expect(input).toHaveFocus()
    })

    it('Escape from a text field focuses its row', async () => {
      const { user } = await render(
        <Files options={{ extra: { photo: <input aria-label="Rename" /> } }} />,
      )

      await user.click(screen.getByRole('textbox', { name: 'Rename' }))
      await user.keyboard('{Escape}')
      expect(row('photo')).toHaveFocus()
    })

    it('ignores Escape a widget already prevented', async () => {
      const { user } = await render(<Files options={{ extra: ESCAPE_PREVENTED }} />)

      const guarded = screen.getByTestId('guarded-report')
      await user.click(guarded)
      await user.keyboard('{Escape}')
      expect(guarded).toHaveFocus()
      await user.keyboard('{F2}')
      expect(row('report')).toHaveFocus()
    })

    it('does not enter the controls of a disabled row', async () => {
      const { user } = await render(<Files options={{ controls: true, disabled: ['report'] }} />)

      await user.tab()
      expect(row('report')).toHaveFocus()
      await user.keyboard('{ArrowRight}')
      expect(row('report')).toHaveFocus()
      await user.keyboard('{F2}')
      expect(row('report')).toHaveFocus()
    })
  })

  describe('keys from inside a row', () => {
    it('types Space and letters into a text field without typeahead or selection', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Files
          rootProps={{ selectable: true, onValueChange }}
          options={{ extra: { report: <input aria-label="Rename" /> } }}
        />,
      )

      const input = screen.getByRole('textbox', { name: 'Rename' }) as HTMLInputElement
      await user.click(input)
      await user.keyboard('n b')
      expect(input).toHaveFocus()
      expect(input.value).toBe('n b')
      expect(onValueChange).not.toHaveBeenCalled()
    })

    it.each([{ key: 'ArrowLeft' }, { key: 'ArrowRight' }])(
      "leaves $key to a text field's caret",
      async ({ key }) => {
        const { user } = await render(
          <Files
            options={{
              controls: true,
              extra: { report: <input aria-label="Rename" defaultValue="abc" /> },
            }}
          />,
        )

        const input = screen.getByRole('textbox', { name: 'Rename' })
        await user.click(input)
        expect(await fireEvent.keyDown(input, { key })).toBe(true)
        expect(input).toHaveFocus()
      },
    )

    it.each([
      {
        name: 'a select',
        control: (
          <select aria-label="Kind" data-testid="control">
            <option>A</option>
            <option>B</option>
          </select>
        ),
      },
      {
        name: 'a radio group',
        control: <input type="radio" name="kind" aria-label="Kind" data-testid="control" />,
      },
    ])('leaves Up and Down to $name', async ({ control }) => {
      await render(<Files options={{ extra: { notes: control } }} />)

      const element = screen.getByTestId('control')
      await focus(element)
      expect(await fireEvent.keyDown(element, { key: 'ArrowDown' })).toBe(true)
      expect(element).toHaveFocus()
      expect(await fireEvent.keyDown(element, { key: 'ArrowUp' })).toBe(true)
      expect(element).toHaveFocus()
    })

    it('moves rows with Up and Down from a checkbox input', async () => {
      const { user } = await render(
        <Files options={{ extra: { notes: <input type="checkbox" aria-label="Star" /> } }} />,
      )

      await focus(screen.getByRole('checkbox', { name: 'Star' }))
      await user.keyboard('{ArrowDown}')
      expect(row('photo')).toHaveFocus()
      await focus(screen.getByRole('checkbox', { name: 'Star' }))
      await user.keyboard('{ArrowUp}')
      expect(row('report')).toHaveFocus()
    })

    it('ignores keys a widget already prevented', async () => {
      const extra = {
        notes: (
          <button
            type="button"
            data-testid="guarded"
            onKeyDown={(event: KeyboardEvent) => event.preventDefault()}
          >
            Guarded
          </button>
        ),
      }
      const { user } = await render(<Files options={{ extra }} />)

      await user.click(screen.getByTestId('guarded'))
      await user.keyboard('{ArrowDown}')
      expect(screen.getByTestId('guarded')).toHaveFocus()
    })

    it('ignores keys from a popup opened from a row', async () => {
      const menu = (
        <Menu.Root>
          <Menu.Trigger data-testid="menu-trigger">Actions</Menu.Trigger>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup data-testid="menu">
                <Menu.Item>Rename</Menu.Item>
                <Menu.Item>Delete</Menu.Item>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      )
      const { user } = await render(<Files options={{ extra: { report: menu } }} />)

      await user.click(screen.getByTestId('menu-trigger'))
      const popup = await screen.findByTestId('menu')
      await waitFor(() => {
        expect(popup.contains(document.activeElement)).toBe(true)
      })
      await user.keyboard('{ArrowDown}')
      expect(popup.contains(document.activeElement)).toBe(true)
      expect(row('notes')).not.toHaveFocus()
      await user.keyboard('{End}')
      expect(popup.contains(document.activeElement)).toBe(true)
      expect(row('slides')).not.toHaveFocus()
    })

    it('ignores keys from a nested grid list', async () => {
      const nested = <GridList.Root aria-label="Versions">{renderRows(['v1', 'v2'])}</GridList.Root>
      const { user } = await render(<Files options={{ extra: { report: nested } }} />)

      await focus(row('v1'))
      await user.keyboard('{ArrowDown}')
      expect(row('v2')).toHaveFocus()
      await user.keyboard('{End}')
      expect(row('v2')).toHaveFocus()
    })

    it("does not run the row's action on Enter from a button inside the row", async () => {
      const onAction = vi.fn()
      const onClick = vi.fn()
      const { user } = await render(
        <Files
          options={{
            itemProps: { report: { onAction } },
            extra: {
              report: (
                <button type="button" onClick={onClick}>
                  Open
                </button>
              ),
            },
          }}
        />,
      )

      await focus(button('Open'))
      await user.keyboard('{Enter}')
      expect(onClick).toHaveBeenCalledTimes(1)
      expect(onAction).not.toHaveBeenCalled()
    })
  })

  describe('prop: orientation', () => {
    it('Right and Left move rows in a horizontal list, not into its controls', async () => {
      const { user } = await render(
        <Files rootProps={{ orientation: 'horizontal' }} options={{ controls: true }} />,
      )

      await user.tab()
      await user.keyboard('{ArrowRight}')
      expect(row('notes')).toHaveFocus()
      await user.keyboard('{ArrowRight}')
      expect(row('photo')).toHaveFocus()
      await user.keyboard('{ArrowLeft}')
      expect(row('notes')).toHaveFocus()
    })

    it('passes Up and Down through in a horizontal list', async () => {
      const { user } = await render(<Files rootProps={{ orientation: 'horizontal' }} />)

      await user.tab()
      await user.keyboard('{ArrowRight}')
      expect(row('notes')).toHaveFocus()
      expect(await fireEvent.keyDown(row('notes'), { key: 'ArrowDown' })).toBe(true)
      expect(row('notes')).toHaveFocus()
      expect(await fireEvent.keyDown(row('notes'), { key: 'ArrowUp' })).toBe(true)
      expect(row('notes')).toHaveFocus()
    })

    it('sets data-orientation="horizontal" and no aria-orientation', async () => {
      await render(<Files rootProps={{ orientation: 'horizontal' }} />)

      expect(grid()).toHaveAttribute('data-orientation', 'horizontal')
      expect(grid()).not.toHaveAttribute('aria-orientation')
    })

    it('swaps Right and Left in a right-to-left horizontal list', async () => {
      const { user } = await render(
        <DirectionProvider direction="rtl">
          <Files rootProps={{ orientation: 'horizontal' }} />
        </DirectionProvider>,
      )

      await user.tab()
      await user.keyboard('{ArrowLeft}')
      expect(row('notes')).toHaveFocus()
      await user.keyboard('{ArrowRight}')
      expect(row('report')).toHaveFocus()
    })
  })

  describe('prop: layout', () => {
    const wrapped = { layout: 'grid', columns: 3 }

    it('Right and Left walk rows in reading order across lines', async () => {
      const { user } = await render(
        <Files rows={EIGHT} rootProps={wrapped} options={{ controls: true }} />,
      )

      await user.tab()
      await user.keyboard('{ArrowRight}{ArrowRight}')
      expect(row('c2')).toHaveFocus()
      await user.keyboard('{ArrowRight}')
      expect(row('c3')).toHaveFocus()
      await user.keyboard('{ArrowLeft}')
      expect(row('c2')).toHaveFocus()
    })

    it('Down and Up keep the column', async () => {
      const { user } = await render(<Files rows={EIGHT} rootProps={wrapped} />)

      await user.tab()
      await user.keyboard('{ArrowRight}{ArrowDown}')
      expect(row('c4')).toHaveFocus()
      await user.keyboard('{ArrowDown}')
      expect(row('c7')).toHaveFocus()
      await user.keyboard('{ArrowUp}')
      expect(row('c4')).toHaveFocus()
      await user.keyboard('{ArrowUp}{ArrowUp}')
      expect(row('c1')).toHaveFocus()
    })

    it('Down into a short last line lands on the last row', async () => {
      const { user } = await render(<Files rows={EIGHT} rootProps={wrapped} />)

      await user.tab()
      await user.keyboard('{ArrowRight}{ArrowRight}{ArrowDown}')
      expect(row('c5')).toHaveFocus()
      await user.keyboard('{ArrowDown}')
      expect(row('c7')).toHaveFocus()
    })

    it('Home and End go to the ends of the visual line', async () => {
      const { user } = await render(<Files rows={EIGHT} rootProps={wrapped} />)

      await user.tab()
      await user.keyboard('{ArrowRight}{ArrowDown}')
      expect(row('c4')).toHaveFocus()
      await user.keyboard('{Home}')
      expect(row('c3')).toHaveFocus()
      await user.keyboard('{End}')
      expect(row('c5')).toHaveFocus()
      await user.keyboard('{ArrowDown}{Home}')
      expect(row('c6')).toHaveFocus()
      await user.keyboard('{End}')
      expect(row('c7')).toHaveFocus()
    })

    it('Ctrl+Home and Ctrl+End go to the first and the last row', async () => {
      const { user } = await render(<Files rows={EIGHT} rootProps={wrapped} />)

      await user.tab()
      await user.keyboard('{ArrowRight}{ArrowDown}')
      expect(row('c4')).toHaveFocus()
      await user.keyboard('{Control>}{End}{/Control}')
      expect(row('c7')).toHaveFocus()
      await user.keyboard('{ArrowUp}{Control>}{Home}{/Control}')
      expect(row('c0')).toHaveFocus()
    })

    it('Page Down and Page Up move ten lines in the same column and clamp', async () => {
      const { user } = await render(<Files rows={cells(36)} rootProps={wrapped} />)

      await user.tab()
      await user.keyboard('{ArrowRight}{PageDown}')
      expect(row('c31')).toHaveFocus()
      await user.keyboard('{PageDown}')
      expect(row('c34')).toHaveFocus()
      await user.keyboard('{PageUp}')
      expect(row('c4')).toHaveFocus()
      await user.keyboard('{PageUp}')
      expect(row('c1')).toHaveFocus()
    })

    it('stops at the first and last line without loopFocus', async () => {
      const { user } = await render(<Files rows={EIGHT} rootProps={wrapped} />)

      await user.tab()
      await user.keyboard('{ArrowRight}{ArrowUp}')
      expect(row('c1')).toHaveFocus()
      await user.keyboard('{ArrowDown}{ArrowDown}{ArrowDown}')
      expect(row('c7')).toHaveFocus()
    })

    it('wraps by column with loopFocus, to the last row when that column is short', async () => {
      const { user } = await render(
        <Files rows={EIGHT} rootProps={{ ...wrapped, loopFocus: true }} />,
      )

      await user.tab()
      await user.keyboard('{ArrowRight}{ArrowUp}')
      expect(row('c7')).toHaveFocus()
      await user.keyboard('{ArrowDown}')
      expect(row('c1')).toHaveFocus()
      await user.keyboard('{ArrowRight}{ArrowUp}')
      expect(row('c7')).toHaveFocus()
    })

    it('swaps Right and Left in RTL', async () => {
      const { user } = await render(
        <DirectionProvider direction="rtl">
          <Files rows={EIGHT} rootProps={wrapped} />
        </DirectionProvider>,
      )

      await user.tab()
      await user.keyboard('{ArrowLeft}')
      expect(row('c1')).toHaveFocus()
      await user.keyboard('{ArrowRight}')
      expect(row('c0')).toHaveFocus()
    })

    it.skipIf(isJSDOM)('measures the columns from the layout without columns', async () => {
      const { user } = await render(
        <Files
          rows={EIGHT}
          rootProps={{
            layout: 'grid',
            style: { display: 'grid', gridTemplateColumns: 'repeat(4, 100px)' },
          }}
        />,
      )

      await user.tab()
      await user.keyboard('{ArrowDown}')
      expect(row('c4')).toHaveFocus()
      await user.keyboard('{End}')
      expect(row('c7')).toHaveFocus()
    })
  })

  describe('typeahead', () => {
    it('focuses the next row whose text starts with the typed characters', async () => {
      const { user } = await render(<Files />)

      await user.tab()
      await user.keyboard('b')
      expect(row('budget')).toHaveFocus()
      await wait(800)
      await user.keyboard('no')
      expect(row('notes')).toHaveFocus()
    })

    it('uses the Item label before the ItemText', async () => {
      const { user } = await render(
        <Files options={{ itemProps: { photo: { label: 'Zebra' } } }} />,
      )

      await user.tab()
      await user.keyboard('z')
      expect(row('photo')).toHaveFocus()
      await wait(800)
      await user.keyboard('{Home}p')
      expect(row('report')).toHaveFocus()
    })

    it('matches the ItemText rather than the whole content', async () => {
      const { user } = await render(
        <Files options={{ prefix: { notes: <span>x-</span> }, controls: true }} />,
      )

      await user.tab()
      await user.keyboard('x')
      expect(row('report')).toHaveFocus()
      await wait(800)
      await user.keyboard('n')
      expect(row('notes')).toHaveFocus()
    })

    it('treats Space as text while typing', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Files rows={['report', 'pine', 'pear']} rootProps={{ selectable: true, onValueChange }} />,
      )

      await user.tab()
      await user.keyboard('pine a')
      expect(row('pine')).toHaveFocus()
      expect(onValueChange).not.toHaveBeenCalled()
    })

    it('does not run from a control', async () => {
      const { user } = await render(<Files options={{ controls: true }} />)

      await user.click(share('report'))
      await user.keyboard('n')
      expect(share('report')).toHaveFocus()
    })

    it('lands on a disabled row', async () => {
      const { user } = await render(<Files options={{ disabled: ['notes'] }} />)

      await user.tab()
      await user.keyboard('n')
      expect(row('notes')).toHaveFocus()
    })
  })

  describe('selection', () => {
    it('does not select when selectable is false', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Files rootProps={{ onValueChange }} />)

      await user.click(content('notes'))
      expect(row('notes')).toHaveFocus()
      await user.keyboard(' {Enter}')
      expect(onValueChange).not.toHaveBeenCalled()
      expect(row('notes')).not.toHaveAttribute('aria-selected')
      expect(row('notes')).not.toHaveAttribute('data-selected')
    })

    it('a press selects a row and reports the pointer reason', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Files rootProps={{ selectable: true, onValueChange }} />)

      expect(selected()).toEqual([])
      await user.click(content('notes'))
      expect(selected()).toEqual(['notes'])
      expect(row('notes')).toHaveFocus()
      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(onValueChange.mock.calls[0][0]).toBe('notes')
      expect(onValueChange.mock.calls[0][1].reason).toBe('pointer')
      await user.click(content('photo'))
      expect(selected()).toEqual(['photo'])
    })

    it('Enter selects a row without an action, with the keyboard reason', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Files rootProps={{ selectable: true, onValueChange }} />)

      await user.tab()
      await user.keyboard('{ArrowDown}')
      expect(selected()).toEqual([])
      await user.keyboard('{Enter}')
      expect(selected()).toEqual(['notes'])
      expect(onValueChange.mock.calls[0][1].reason).toBe('keyboard')
    })

    it('Space selects a row, with the keyboard reason', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Files rootProps={{ selectable: true, onValueChange }} />)

      await user.tab()
      await user.keyboard('{ArrowDown}{ArrowDown}')
      expect(selected()).toEqual([])
      await user.keyboard(' ')
      expect(selected()).toEqual(['photo'])
      expect(onValueChange.mock.calls[0][0]).toBe('photo')
      expect(onValueChange.mock.calls[0][1].reason).toBe('keyboard')
    })

    it('a second press on the selected row keeps the single selection', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Files rootProps={{ selectable: true, onValueChange }} />)

      await user.click(content('notes'))
      await user.click(content('notes'))
      expect(selected()).toEqual(['notes'])
      expect(onValueChange).toHaveBeenCalledTimes(1)
      await user.keyboard(' ')
      expect(selected()).toEqual(['notes'])
      expect(onValueChange).toHaveBeenCalledTimes(1)
    })

    it('the indicator selects its row', async () => {
      const { user } = await render(
        <Files rootProps={{ selectable: true }} options={{ indicator: true }} />,
      )

      expect(indicator('photo')).toHaveAttribute('aria-hidden', 'true')
      expect(indicator('photo')).not.toHaveAttribute('data-selected')
      await user.click(indicator('photo'))
      expect(selected()).toEqual(['photo'])
      expect(indicator('photo')).toHaveAttribute('data-selected')
    })

    it('renders the indicator only while its row is selected, unless keepMounted', async () => {
      const { user } = await render(
        <GridList.Root aria-label="Files" selectable data-testid="grid">
          <GridList.Item value="report" data-testid="row-report">
            <GridList.ItemContent data-testid="content-report">
              <GridList.ItemIndicator data-testid="indicator-report" />
              <GridList.ItemText>Report.pdf</GridList.ItemText>
            </GridList.ItemContent>
          </GridList.Item>
        </GridList.Root>,
      )

      expect(screen.queryByTestId('indicator-report')).toBe(null)
      await user.click(content('report'))
      expect(indicator('report')).toBeInTheDocument()
    })

    it('keeps the value when onValueChange cancels the change', async () => {
      const onValueChange = vi.fn((_value: unknown, details: { cancel: () => void }) =>
        details.cancel(),
      )
      const { user } = await render(<Files rootProps={{ selectable: true, onValueChange }} />)

      await user.click(content('notes'))
      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(selected()).toEqual([])
    })

    it('keeps a controlled value until the prop changes', async () => {
      const onValueChange = vi.fn()
      const { user, setProps } = await render(
        <Files rootProps={{ selectable: true, value: 'report', onValueChange }} />,
      )

      await user.click(content('notes'))
      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(selected()).toEqual(['report'])
      await setProps({ rootProps: { selectable: true, value: 'notes', onValueChange } })
      expect(selected()).toEqual(['notes'])
    })

    it('compares values with isItemEqualToValue', async () => {
      await render(
        <Files
          rootProps={{
            selectable: true,
            value: { id: 'photo' },
            isItemEqualToValue: (item: string, value: { id: string }) => item === value.id,
          }}
        />,
      )

      expect(selected()).toEqual(['photo'])
    })

    it('does not select a disabled row, and a press only focuses it', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Files rootProps={{ selectable: true, onValueChange }} options={{ disabled: ['notes'] }} />,
      )

      await user.click(content('notes'))
      expect(row('notes')).toHaveFocus()
      await user.keyboard(' {Enter}')
      expect(onValueChange).not.toHaveBeenCalled()
      expect(row('notes')).not.toHaveAttribute('aria-selected')
      expect(row('notes')).not.toHaveAttribute('data-selected')
    })

    it('does not select a row with selectable={false}', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Files
          rootProps={{ selectable: true, onValueChange }}
          options={{ itemProps: { notes: { selectable: false } } }}
        />,
      )

      await user.click(content('notes'))
      await user.keyboard(' {Enter}')
      expect(onValueChange).not.toHaveBeenCalled()
      await user.click(content('photo'))
      expect(onValueChange).toHaveBeenCalledTimes(1)
    })

    it('a press inside a button does not select the row', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Files rootProps={{ selectable: true, onValueChange }} options={{ controls: true }} />,
      )

      await user.click(share('notes'))
      expect(share('notes')).toHaveFocus()
      expect(onValueChange).not.toHaveBeenCalled()
      expect(selected()).toEqual([])
    })

    it('a press on a label inside the row does not select it', async () => {
      const onValueChange = vi.fn()
      const extra = {
        notes: (
          <label data-testid="star-label">
            <input type="checkbox" />
            Starred
          </label>
        ),
      }
      const { user } = await render(
        <Files rootProps={{ selectable: true, onValueChange }} options={{ extra }} />,
      )

      await user.click(screen.getByTestId('star-label'))
      expect(screen.getByRole('checkbox')).toBeChecked()
      expect(onValueChange).not.toHaveBeenCalled()
      await user.click(content('notes'))
      expect(onValueChange).toHaveBeenCalledTimes(1)
    })
  })

  describe('prop: multiple', () => {
    const multiple = { selectable: true, multiple: true }

    it('a press toggles a row and reports arrays', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Files rootProps={{ ...multiple, onValueChange }} />)

      await user.click(content('notes'))
      await user.click(content('budget'))
      expect(selected()).toEqual(['notes', 'budget'])
      expect(sorted(onValueChange.mock.calls[1][0])).toEqual(['budget', 'notes'])
      await user.click(content('notes'))
      expect(selected()).toEqual(['budget'])
    })

    it('Space and Enter toggle the focused row', async () => {
      const { user } = await render(<Files rootProps={{ ...multiple, defaultValue: ['report'] }} />)

      await user.tab()
      await user.keyboard(' ')
      expect(selected()).toEqual([])
      await user.keyboard('{ArrowDown}{Enter}')
      expect(selected()).toEqual(['notes'])
      await user.keyboard('{Enter}')
      expect(selected()).toEqual([])
    })

    it('the indicator toggles its row', async () => {
      const { user } = await render(
        <Files
          rootProps={{ ...multiple, defaultValue: ['report'] }}
          options={{ indicator: true }}
        />,
      )

      await user.click(indicator('photo'))
      expect(selected()).toEqual(['report', 'photo'])
      await user.click(indicator('report'))
      expect(selected()).toEqual(['photo'])
    })

    it('starts at focus after removing the range anchor', async () => {
      const files = ['notes', 'photo', 'budget', 'report']
      const { user, setProps } = await render(<Files rows={files} rootProps={multiple} />)
      await user.click(content('report'))
      await user.keyboard(' {Home}')
      expect(row('notes')).toHaveFocus()
      await setProps({ rows: files.slice(0, -1) })
      expect(row('notes')).toHaveFocus()
      await user.keyboard('{Shift>}{ArrowDown}{ArrowDown}{/Shift}')
      expect(selected()).toEqual(['notes', 'photo', 'budget'])
    })

    it('does not keep the anchor of a canceled first range', async () => {
      const onValueChange = vi.fn().mockImplementationOnce((_value, details) => details.cancel())
      const { user } = await render(<Files rootProps={{ ...multiple, onValueChange }} />)
      await user.tab()
      await user.keyboard('{Shift>}{ArrowDown}{/Shift}')
      expect(selected()).toEqual([])
      await user.keyboard('{Shift>}{ArrowDown}{/Shift}')
      expect(selected()).toEqual(['notes', 'photo'])
    })

    it('discards the anchor of a refused controlled press', async () => {
      const onValueChange = vi.fn((_value, details) => {
        if (customElements.get('hamur-grid-list')) details.cancel()
      })
      const rootProps = { ...multiple, value: [], onValueChange }
      const { user } = await render(<Files rootProps={rootProps} />)
      await user.click(content('report'))
      await user.keyboard('{Shift>}')
      await user.click(content('photo'))
      await user.keyboard('{/Shift}')
      expect(onValueChange.mock.calls[1][0]).toEqual(['photo'])
    })

    it('keeps the range anchor after a canceled toggle', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Files rootProps={{ ...multiple, onValueChange }} />)

      await user.click(content('notes'))
      onValueChange.mockImplementationOnce((_value, details) => details.cancel())
      await user.click(content('slides'))
      expect(selected()).toEqual(['notes'])
      await user.keyboard('{Shift>}')
      await user.click(content('photo'))
      await user.keyboard('{/Shift}')
      expect(selected()).toEqual(['notes', 'photo'])
    })

    it('keeps the range anchor after a canceled select all', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Files rootProps={{ ...multiple, onValueChange }} />)

      await user.click(content('notes'))
      onValueChange.mockImplementationOnce((_value, details) => details.cancel())
      await user.keyboard('{Control>}a{/Control}')
      expect(selected()).toEqual(['notes'])
      await user.keyboard('{Shift>}')
      await user.click(content('budget'))
      await user.keyboard('{/Shift}')
      expect(selected()).toEqual(['notes', 'photo', 'budget'])
    })

    it('starts a new range from the replacement controlled selection', async () => {
      const onValueChange = vi.fn()
      const { user, setProps } = await render(
        <Files rootProps={{ ...multiple, value: ['report'], onValueChange }} />,
      )

      await user.click(content('notes'))
      await setProps({ rootProps: { ...multiple, value: ['slides'], onValueChange } })
      await user.keyboard('{Shift>}{ArrowDown}{/Shift}')
      expect(sorted(onValueChange.mock.calls.at(-1)![0])).toEqual(['notes', 'photo', 'slides'])
    })

    it('Shift+press selects the range from the anchor', async () => {
      const { user } = await render(<Files rootProps={multiple} />)

      await user.click(content('notes'))
      await user.keyboard('{Shift>}')
      await user.click(content('budget'))
      await user.keyboard('{/Shift}')
      expect(selected()).toEqual(['notes', 'photo', 'budget'])
    })

    it.each([{ modifier: 'Control' }, { modifier: 'Meta' }])(
      '$modifier+press toggles one row and keeps the rest',
      async ({ modifier }) => {
        const { user } = await render(
          <Files rootProps={{ ...multiple, defaultValue: ['report', 'photo'] }} />,
        )

        await user.keyboard(`{${modifier}>}`)
        await user.click(content('report'))
        await user.click(content('slides'))
        await user.keyboard(`{/${modifier}}`)
        expect(selected()).toEqual(['photo', 'slides'])
      },
    )

    it('Shift+Down extends the range and Shift+Up shrinks it back', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Files rootProps={{ ...multiple, defaultValue: ['report'], onValueChange }} />,
      )

      await user.tab()
      await user.keyboard('{Shift>}{ArrowDown}{ArrowDown}{/Shift}')
      expect(row('photo')).toHaveFocus()
      expect(selected()).toEqual(['report', 'notes', 'photo'])
      await user.keyboard('{Shift>}{ArrowUp}{/Shift}')
      expect(row('notes')).toHaveFocus()
      expect(selected()).toEqual(['report', 'notes'])
      expect(onValueChange.mock.calls.at(-1)![1].reason).toBe('keyboard')
    })

    it('Shift+Home and Shift+End extend the range', async () => {
      const { user } = await render(<Files rootProps={multiple} />)

      await user.click(content('photo'))
      await user.keyboard('{Shift>}{End}{/Shift}')
      expect(selected()).toEqual(['photo', 'budget', 'slides'])
      await user.keyboard('{Shift>}{Home}{/Shift}')
      expect(selected()).toEqual(['report', 'notes', 'photo'])
    })

    it('Shift+Space selects from the anchor to the focused row', async () => {
      const { user } = await render(<Files rootProps={multiple} />)

      await user.click(content('notes'))
      await user.keyboard('{ArrowDown}{ArrowDown}')
      expect(row('budget')).toHaveFocus()
      expect(selected()).toEqual(['notes'])
      await user.keyboard('{Shift>} {/Shift}')
      expect(selected()).toEqual(['notes', 'photo', 'budget'])
    })

    it('Ctrl+Shift+End and Ctrl+Shift+Home select to the last and the first row', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Files rootProps={{ ...multiple, onValueChange }} />)

      await user.click(content('photo'))
      await user.keyboard('{Control>}{Shift>}{End}{/Shift}{/Control}')
      expect(row('slides')).toHaveFocus()
      expect(selected()).toEqual(['photo', 'budget', 'slides'])
      await user.keyboard('{Control>}{Shift>}{Home}{/Shift}{/Control}')
      expect(row('report')).toHaveFocus()
      expect(selected()).toEqual(['report', 'notes', 'photo'])
      expect(onValueChange).toHaveBeenCalledTimes(3)
    })

    it.each([{ modifier: 'Control' }, { modifier: 'Meta' }])(
      '$modifier+A selects every enabled row and clears them when all are selected',
      async ({ modifier }) => {
        const onValueChange = vi.fn()
        const { user } = await render(
          <Files rootProps={{ ...multiple, onValueChange }} options={{ disabled: ['budget'] }} />,
        )

        await user.tab()
        await user.keyboard(`{${modifier}>}a{/${modifier}}`)
        expect(onValueChange).toHaveBeenCalledTimes(1)
        expect(sorted(onValueChange.mock.calls[0][0])).toEqual([
          'notes',
          'photo',
          'report',
          'slides',
        ])
        expect(onValueChange.mock.calls[0][1].reason).toBe('keyboard')
        expect(row('report')).toHaveFocus()
        await user.keyboard(`{${modifier}>}a{/${modifier}}`)
        expect(selected()).toEqual([])
      },
    )

    it('a range skips disabled rows', async () => {
      const { user } = await render(
        <Files rootProps={multiple} options={{ disabled: ['photo'] }} />,
      )

      await user.click(content('notes'))
      await user.keyboard('{Shift>}{End}{/Shift}')
      expect(selected()).toEqual(['notes', 'budget', 'slides'])
    })

    it('moving focus does not move the anchor', async () => {
      const { user } = await render(<Files rootProps={multiple} />)

      await user.click(content('photo'))
      await user.keyboard('{Home}{ArrowDown}')
      expect(row('notes')).toHaveFocus()
      await user.keyboard('{End}{Shift>} {/Shift}')
      expect(selected()).toEqual(['photo', 'budget', 'slides'])
    })

    it('calls onValueChange once per gesture', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Files rootProps={{ ...multiple, onValueChange }} />)

      await user.click(content('report'))
      expect(onValueChange).toHaveBeenCalledTimes(1)
      await user.keyboard('{Shift>}{End}{/Shift}')
      expect(onValueChange).toHaveBeenCalledTimes(2)
      expect(onValueChange.mock.calls[1][0]).toHaveLength(5)
      await user.keyboard('{Control>}a{/Control}')
      expect(onValueChange).toHaveBeenCalledTimes(3)
    })

    it('does not deselect the last row with disallowEmptySelection', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Files
          rootProps={{
            ...multiple,
            disallowEmptySelection: true,
            defaultValue: ['report', 'photo'],
            onValueChange,
          }}
        />,
      )

      await user.click(content('photo'))
      expect(selected()).toEqual(['report'])
      await user.click(content('report'))
      expect(selected()).toEqual(['report'])
      await user.keyboard(' ')
      expect(selected()).toEqual(['report'])
      expect(onValueChange).toHaveBeenCalledTimes(1)
    })

    it('a range in the wrapped layout follows reading order', async () => {
      const { user } = await render(
        <Files rows={EIGHT} rootProps={{ ...multiple, layout: 'grid', columns: 3 }} />,
      )

      await user.click(content('c1'))
      await user.keyboard('{Shift>}{ArrowDown}{/Shift}')
      expect(row('c4')).toHaveFocus()
      expect(selected()).toEqual(['c1', 'c2', 'c3', 'c4'])
    })
  })

  describe('prop: selectOnPress', () => {
    it('with false, a press runs onAction and does not select', async () => {
      const onAction = vi.fn()
      const onValueChange = vi.fn()
      const { user } = await render(
        <Files
          rootProps={{ selectable: true, selectOnPress: false, onValueChange }}
          options={{ itemProps: { notes: { onAction } } }}
        />,
      )

      await user.click(content('notes'))
      expect(onAction).toHaveBeenCalledTimes(1)
      expect(onAction.mock.calls[0][0].reason).toBe('pointer')
      expect(onValueChange).not.toHaveBeenCalled()
      expect(selected()).toEqual([])
    })

    it('with false, the indicator still toggles and runs no action', async () => {
      const onAction = vi.fn()
      const { user } = await render(
        <Files
          rootProps={{ selectable: true, multiple: true, selectOnPress: false }}
          options={{ indicator: true, itemProps: { notes: { onAction } } }}
        />,
      )

      await user.click(indicator('notes'))
      expect(selected()).toEqual(['notes'])
      await user.click(indicator('notes'))
      expect(selected()).toEqual([])
      expect(onAction).not.toHaveBeenCalled()
    })

    it('with false, Space still selects', async () => {
      const onAction = vi.fn()
      const { user } = await render(
        <Files
          rootProps={{ selectable: true, selectOnPress: false }}
          options={{ itemProps: { report: { onAction } } }}
        />,
      )

      await user.tab()
      await user.keyboard(' ')
      expect(selected()).toEqual(['report'])
      expect(onAction).not.toHaveBeenCalled()
    })
  })

  describe('actions', () => {
    it('Enter runs onAction instead of selecting, with the keyboard reason', async () => {
      const onAction = vi.fn()
      const onValueChange = vi.fn()
      const { user } = await render(
        <Files
          rootProps={{ selectable: true, onValueChange }}
          options={{ itemProps: { report: { onAction } } }}
        />,
      )

      await user.tab()
      await user.keyboard('{Enter}')
      expect(onAction).toHaveBeenCalledTimes(1)
      expect(onAction.mock.calls[0][0].reason).toBe('keyboard')
      expect(onValueChange).not.toHaveBeenCalled()
      await user.keyboard(' ')
      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(onAction).toHaveBeenCalledTimes(1)
    })

    it('Space runs onAction on a row that is not selectable', async () => {
      const onAction = vi.fn()
      const { user } = await render(<Files options={{ itemProps: { report: { onAction } } }} />)

      await user.tab()
      await user.keyboard(' ')
      expect(onAction).toHaveBeenCalledTimes(1)
      expect(onAction.mock.calls[0][0].reason).toBe('keyboard')
    })

    it('a press runs onAction on a row that is not selectable, with the pointer reason', async () => {
      const onAction = vi.fn()
      const { user } = await render(<Files options={{ itemProps: { photo: { onAction } } }} />)

      await user.click(content('photo'))
      expect(onAction).toHaveBeenCalledTimes(1)
      expect(onAction.mock.calls[0][0].reason).toBe('pointer')
      expect(row('photo')).toHaveFocus()
    })

    it('a press on a selectable row selects it and runs no action', async () => {
      const onAction = vi.fn()
      const { user } = await render(
        <Files rootProps={{ selectable: true }} options={{ itemProps: { photo: { onAction } } }} />,
      )

      await user.click(content('photo'))
      expect(selected()).toEqual(['photo'])
      expect(onAction).not.toHaveBeenCalled()
    })

    it('does not run on a disabled row', async () => {
      const onAction = vi.fn()
      const { user } = await render(
        <Files options={{ disabled: ['report'], itemProps: { report: { onAction } } }} />,
      )

      await user.click(content('report'))
      expect(row('report')).toHaveFocus()
      await user.keyboard('{Enter} ')
      expect(onAction).not.toHaveBeenCalled()
    })

    it('runs on keydown', async () => {
      const onAction = vi.fn()
      const { user } = await render(<Files options={{ itemProps: { report: { onAction } } }} />)

      await user.tab()
      await fireEvent.keyDown(row('report'), { key: 'Enter' })
      expect(onAction).toHaveBeenCalledTimes(1)
    })
  })

  describe('links', () => {
    it('a link inside a row keeps its role and its href', async () => {
      await render(<Files options={{ extra: link(() => {}) }} />)

      const anchor = screen.getByRole('link', { name: 'Open' })
      expect(anchor).toHaveAttribute('href', '#report')
      expect(row('report')).toContainElement(anchor)
    })

    it("Enter on the focused link follows it and does not run the row's action", async () => {
      const onClick = vi.fn((event: Event) => event.preventDefault())
      const onAction = vi.fn()
      const { user } = await render(
        <Files options={{ extra: link(onClick), itemProps: { report: { onAction } } }} />,
      )

      await user.tab()
      await user.keyboard('{ArrowRight}')
      expect(screen.getByRole('link', { name: 'Open' })).toHaveFocus()
      await user.keyboard('{Enter}')
      expect(onClick).toHaveBeenCalledTimes(1)
      expect(onAction).not.toHaveBeenCalled()
    })
  })

  describe('disabled', () => {
    it('Root disabled stops presses, keys and moves', async () => {
      const onValueChange = vi.fn()
      const onAction = vi.fn()
      const onItemMove = vi.fn()
      const { user } = await render(
        <Files
          rootProps={{
            disabled: true,
            selectable: true,
            multiple: true,
            allowMove: true,
            onValueChange,
            onItemMove,
          }}
          options={{ itemProps: { report: { onAction } } }}
        />,
      )

      await user.click(content('report'))
      expect(row('report')).not.toHaveFocus()
      // A disabled root's rows cannot take focus, and the test utils' keyDown wants the focused
      // element: the keys go to the row as a script or a reader's virtual cursor would send them.
      await act(async () => {
        ;[
          { key: 'Enter' },
          { key: ' ' },
          { key: 'a', ctrlKey: true },
          { key: 'x', ctrlKey: true },
        ].forEach((init) => {
          row('report').dispatchEvent(
            new KeyboardEvent('keydown', { ...init, bubbles: true, cancelable: true }),
          )
        })
      })
      expect(row('report')).not.toHaveAttribute('data-moving')
      expect(grid()).not.toHaveAttribute('data-moving')
      expect(onValueChange).not.toHaveBeenCalled()
      expect(onAction).not.toHaveBeenCalled()
      expect(onItemMove).not.toHaveBeenCalled()
      expect(screen.getAllByRole('row').every((element) => !element.draggable)).toBe(true)
    })

    it('a disabled row is focusable but not selectable, actionable or movable', async () => {
      const onValueChange = vi.fn()
      const onAction = vi.fn()
      const { user } = await render(
        <Files
          rootProps={{ selectable: true, allowMove: true, onValueChange }}
          options={{ disabled: ['notes'], itemProps: { notes: { onAction } } }}
        />,
      )

      await user.tab()
      await user.keyboard('{ArrowDown}')
      expect(row('notes')).toHaveFocus()
      await user.keyboard(' {Enter}{Control>}x{/Control}')
      expect(onValueChange).not.toHaveBeenCalled()
      expect(onAction).not.toHaveBeenCalled()
      expect(row('notes')).not.toHaveAttribute('data-moving')
      expect(grid()).not.toHaveAttribute('data-moving')
    })

    it('sets data-disabled on a Group when the root is disabled', async () => {
      const { setProps } = await render(<Grouped />)

      expect(screen.getByTestId('group-media')).not.toHaveAttribute('data-disabled')
      await setProps({ rootProps: { disabled: true } })
      expect(screen.getByTestId('group-media')).toHaveAttribute('data-disabled')
    })
  })

  describe('groups', () => {
    it('navigation crosses groups in document order', async () => {
      const { user } = await render(<Grouped />)

      await user.tab()
      await user.keyboard('{ArrowDown}{ArrowDown}')
      expect(row('photo')).toHaveFocus()
      await user.keyboard('{ArrowUp}')
      expect(row('notes')).toHaveFocus()
      await user.keyboard('{End}')
      expect(row('slides')).toHaveFocus()
    })

    it('the GroupLabel is not focusable', async () => {
      const { user } = await render(<Grouped />)

      expect(screen.getByTestId('label-media')).not.toHaveAttribute('tabindex')
      await user.tab()
      await user.keyboard('{ArrowDown}{ArrowDown}')
      expect(screen.getByTestId('label-media')).not.toHaveFocus()
      expect(row('photo')).toHaveFocus()
    })
  })

  describe('Empty', () => {
    it('renders only while the list has no rows', async () => {
      const empty = <GridList.Empty data-testid="empty">No files</GridList.Empty>
      const { setProps } = await render(<Files rows={[]} empty={empty} />)

      expect(screen.getByTestId('empty').textContent).toBe('No files')
      expect(screen.getByTestId('empty')).not.toHaveAttribute('role')
      await setProps({ rows: ['report'], empty })
      expect(screen.queryByTestId('empty')).toBe(null)
      await setProps({ rows: [], empty })
      expect(screen.getByTestId('empty')).toBeInTheDocument()
    })

    it('sets data-empty on the root while Empty shows', async () => {
      const empty = <GridList.Empty data-testid="empty">No files</GridList.Empty>
      const { setProps } = await render(<Files rows={['report']} empty={empty} />)

      expect(grid()).not.toHaveAttribute('data-empty')
      await setProps({ rows: [], empty })
      expect(grid()).toHaveAttribute('data-empty')
    })

    it('its button is reachable by Tab', async () => {
      const empty = (
        <GridList.Empty>
          <button type="button">Upload</button>
        </GridList.Empty>
      )
      const { user } = await render(<Files rows={[]} empty={empty} />)

      await user.tab()
      expect(button('Upload')).toHaveFocus()
      await user.tab()
      expect(button('After')).toHaveFocus()
    })
  })

  describe('prop: virtualized', () => {
    it('sets aria-rowcount from items and aria-rowindex from the Item index', async () => {
      await render(<Windowed first={40} />)

      expect(grid()).toHaveAttribute('aria-rowcount', '100')
      expect(row('r40')).toHaveAttribute('aria-rowindex', '41')
      expect(row('r47')).toHaveAttribute('aria-rowindex', '48')
      expect(row('r40')).not.toHaveAttribute('aria-posinset')
      expect(row('r40')).not.toHaveAttribute('aria-setsize')
    })

    it('restores focus by value after sorting offscreen rows', async () => {
      const { user, setProps } = await render(<Windowed first={0} onHighlighted={vi.fn()} />)
      await user.tab()
      expect(row('r0')).toHaveFocus()
      await setProps({ first: 40 })
      const data = [MANY[1], MANY[0], ...MANY.slice(2)]
      await setProps({ first: 0, rootProps: { items: data } })
      await waitFor(() => expect(row('r0')).toHaveFocus())
    })

    it('calls onItemHighlighted for an unmounted target and focuses it once mounted', async () => {
      const onHighlighted = vi.fn()
      const { user } = await render(<Windowed onHighlighted={onHighlighted} />)

      await user.tab()
      expect(queryRow('r8')).toBe(null)
      for (let index = 1; index < WINDOW; index += 1) {
        await user.keyboard('{ArrowDown}')
      }
      expect(row('r7')).toHaveFocus()
      expect(onHighlighted).not.toHaveBeenCalled()
      await user.keyboard('{ArrowDown}')
      expect(onHighlighted).toHaveBeenCalledTimes(1)
      expect(onHighlighted.mock.calls[0][0]).toBe('r8')
      expect(onHighlighted.mock.calls[0][1]).toMatchObject({ index: 8, reason: 'keyboard' })
      await waitFor(() => {
        expect(row('r8')).toHaveFocus()
      })
    })

    it('End reaches the last item', async () => {
      const onHighlighted = vi.fn()
      const { user } = await render(<Windowed onHighlighted={onHighlighted} />)

      await user.tab()
      expect(queryRow('r99')).toBe(null)
      await user.keyboard('{End}')
      expect(onHighlighted).toHaveBeenLastCalledWith('r99', expect.objectContaining({ index: 99 }))
      await waitFor(() => {
        expect(row('r99')).toHaveFocus()
      })
    })

    it.each([{ modifier: 'Control' }, { modifier: 'Meta' }])(
      '$modifier+A selects all items, mounted or not',
      async ({ modifier }) => {
        const onValueChange = vi.fn()
        const { user } = await render(
          <Windowed rootProps={{ selectable: true, multiple: true, onValueChange }} />,
        )

        await user.tab()
        await user.keyboard(`{${modifier}>}a{/${modifier}}`)
        expect(onValueChange).toHaveBeenCalledTimes(1)
        expect(onValueChange.mock.calls[0][0]).toEqual(MANY)
      },
    )

    it('Shift+End selects over unmounted rows', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Windowed rootProps={{ selectable: true, multiple: true, onValueChange }} />,
      )

      await user.tab()
      await user.keyboard('{ArrowDown}{ArrowDown}{ArrowDown} ')
      expect(onValueChange.mock.calls.at(-1)![0]).toEqual(['r3'])
      await user.keyboard('{Shift>}{End}{/Shift}')
      expect(onValueChange.mock.calls.at(-1)![0]).toEqual(MANY.slice(3))
      await waitFor(() => {
        expect(row('r99')).toHaveFocus()
      })
    })

    it('typeahead uses itemToStringLabel over unmounted items', async () => {
      const onHighlighted = vi.fn()
      const { user } = await render(<Windowed onHighlighted={onHighlighted} />)

      await user.tab()
      expect(queryRow('r25')).toBe(null)
      expect(labelOf('r25')).toBe('z25')
      await user.keyboard('z')
      expect(onHighlighted).toHaveBeenLastCalledWith('r25', expect.objectContaining({ index: 25 }))
      await waitFor(() => {
        expect(row('r25')).toHaveFocus()
      })
    })
  })

  describe('moving rows', () => {
    it.each([{ modifier: 'Control' }, { modifier: 'Meta' }])(
      '$modifier+X then $modifier+V moves a row before the focused row going up and after it going down',
      async ({ modifier }) => {
        const onItemMove = vi.fn()
        const { user } = await render(<Files rootProps={{ allowMove: true, onItemMove }} />)
        const cut = `{${modifier}>}x{/${modifier}}`
        const paste = `{${modifier}>}v{/${modifier}}`

        await user.tab()
        await user.keyboard('{ArrowDown}{ArrowDown}')
        expect(row('photo')).toHaveFocus()
        await user.keyboard(`${cut}{ArrowUp}${paste}`)
        expect(onItemMove).toHaveBeenCalledTimes(1)
        expect(onItemMove.mock.calls[0][0]).toEqual({
          items: ['photo'],
          target: 'notes',
          position: 'before',
        })
        expect(onItemMove.mock.calls[0][1].reason).toBe('keyboard')

        await user.keyboard(`{Home}${cut}{ArrowDown}{ArrowDown}${paste}`)
        expect(onItemMove).toHaveBeenCalledTimes(2)
        expect(onItemMove.mock.calls[1][0]).toEqual({
          items: ['report'],
          target: 'photo',
          position: 'after',
        })
      },
    )

    it('sets data-moving on the root and the moved rows while a move is pending', async () => {
      const { user } = await render(<Files rootProps={{ allowMove: true }} />)

      await user.tab()
      expect(grid()).not.toHaveAttribute('data-moving')
      await user.keyboard('{Control>}x{/Control}')
      expect(grid()).toHaveAttribute('data-moving')
      expect(row('report')).toHaveAttribute('data-moving')
      expect(content('report')).toHaveAttribute('data-moving')
      expect(row('notes')).not.toHaveAttribute('data-moving')
      await user.keyboard('{End}{Control>}v{/Control}')
      expect(grid()).not.toHaveAttribute('data-moving')
      expect(row('report')).not.toHaveAttribute('data-moving')
    })

    it('moves the selected rows when the started row is selected', async () => {
      const onItemMove = vi.fn()
      const { user } = await render(
        <Files
          rootProps={{
            allowMove: true,
            selectable: true,
            multiple: true,
            defaultValue: ['report', 'photo'],
            onItemMove,
          }}
        />,
      )

      await user.tab()
      expect(row('report')).toHaveFocus()
      await user.keyboard('{Control>}x{/Control}')
      expect(row('photo')).toHaveAttribute('data-moving')
      await user.keyboard('{End}{Control>}v{/Control}')
      expect(sorted(onItemMove.mock.calls[0][0].items)).toEqual(['photo', 'report'])
      expect(onItemMove.mock.calls[0][0]).toMatchObject({ target: 'slides', position: 'after' })
    })

    it('moves only the started row when it is not selected', async () => {
      const onItemMove = vi.fn()
      const { user } = await render(
        <Files
          rootProps={{
            allowMove: true,
            selectable: true,
            multiple: true,
            defaultValue: ['photo'],
            onItemMove,
          }}
        />,
      )

      await user.tab()
      await user.keyboard('{Home}{Control>}x{/Control}')
      expect(row('report')).toHaveAttribute('data-moving')
      expect(row('photo')).not.toHaveAttribute('data-moving')
      await user.keyboard('{End}{Control>}v{/Control}')
      expect(onItemMove.mock.calls[0][0].items).toEqual(['report'])
    })

    it('refuses a drop onto a moved row and keeps the move pending', async () => {
      const onItemMove = vi.fn()
      const { user } = await render(
        <Files
          rootProps={{
            allowMove: true,
            selectable: true,
            multiple: true,
            defaultValue: ['report', 'photo'],
            onItemMove,
          }}
        />,
      )

      await user.tab()
      await user.keyboard('{Control>}x{/Control}{ArrowDown}{ArrowDown}')
      expect(row('photo')).toHaveFocus()
      await user.keyboard('{Control>}v{/Control}')
      expect(onItemMove).not.toHaveBeenCalled()
      expect(grid()).toHaveAttribute('data-moving')
      await user.keyboard('{ArrowDown}{Control>}v{/Control}')
      expect(onItemMove).toHaveBeenCalledTimes(1)
      expect(onItemMove.mock.calls[0][0]).toMatchObject({ target: 'budget', position: 'after' })
    })

    it('refuses a drop onto a disabled row', async () => {
      const onItemMove = vi.fn()
      const { user } = await render(
        <Files rootProps={{ allowMove: true, onItemMove }} options={{ disabled: ['notes'] }} />,
      )

      await user.tab()
      await user.keyboard('{Control>}x{/Control}{ArrowDown}{Control>}v{/Control}')
      expect(onItemMove).not.toHaveBeenCalled()
      await user.keyboard('{ArrowDown}{Control>}v{/Control}')
      expect(onItemMove).toHaveBeenCalledTimes(1)
    })

    it('Escape cancels a pending move', async () => {
      const onItemMove = vi.fn()
      const { user } = await render(<Files rootProps={{ allowMove: true, onItemMove }} />)

      await user.tab()
      await user.keyboard('{Control>}x{/Control}{ArrowDown}')
      expect(grid()).toHaveAttribute('data-moving')
      expect(await fireEvent.keyDown(row('notes'), { key: 'Escape' })).toBe(false)
      expect(grid()).not.toHaveAttribute('data-moving')
      expect(row('report')).not.toHaveAttribute('data-moving')
      await user.keyboard('{Control>}v{/Control}')
      expect(onItemMove).not.toHaveBeenCalled()
    })

    it('asks canMove with the move details and does not move when it refuses', async () => {
      const onItemMove = vi.fn()
      const canMove = vi.fn(() => false)
      const { user } = await render(<Files rootProps={{ allowMove: true, canMove, onItemMove }} />)

      await user.tab()
      await user.keyboard('{Control>}x{/Control}{ArrowDown}{Control>}v{/Control}')
      expect(canMove).toHaveBeenCalled()
      expect(canMove.mock.calls.at(-1)![0]).toEqual({
        items: ['report'],
        target: 'notes',
        position: 'after',
      })
      expect(onItemMove).not.toHaveBeenCalled()
    })

    it('actionsRef starts, completes and cancels a move, with the none reason', async () => {
      const onItemMove = vi.fn()
      const actionsRef: { current: any } = { current: null }
      const { user } = await render(
        <Files rootProps={{ allowMove: true, actionsRef, onItemMove }} />,
      )

      await user.tab()
      await user.keyboard('{ArrowDown}')
      await act(async () => {
        actionsRef.current.startMove()
      })
      expect(row('notes')).toHaveAttribute('data-moving')
      let completed: boolean | undefined
      await act(async () => {
        completed = actionsRef.current.completeMove('slides', 'after')
      })
      expect(completed).toBe(true)
      expect(onItemMove).toHaveBeenCalledTimes(1)
      expect(onItemMove.mock.calls[0][0]).toEqual({
        items: ['notes'],
        target: 'slides',
        position: 'after',
      })
      expect(onItemMove.mock.calls[0][1].reason).toBe('none')

      await act(async () => {
        actionsRef.current.startMove()
      })
      expect(grid()).toHaveAttribute('data-moving')
      await act(async () => {
        actionsRef.current.cancelMove()
      })
      expect(grid()).not.toHaveAttribute('data-moving')
      await act(async () => {
        completed = actionsRef.current.completeMove('report', 'before')
      })
      expect(completed).toBe(false)
      expect(onItemMove).toHaveBeenCalledTimes(1)
    })

    it('keeps focus on the moved row after the app reorders', async () => {
      const { user } = await render(<Reorderable />)

      await user.tab()
      await user.keyboard('{Control>}x{/Control}{End}{Control>}v{/Control}')
      await waitFor(() => {
        expect(rows()).toEqual(['notes', 'photo', 'budget', 'slides', 'report'])
      })
      await waitFor(() => {
        expect(row('report')).toHaveFocus()
      })
    })

    it('does nothing without allowMove', async () => {
      const onItemMove = vi.fn()
      const { user } = await render(<Files rootProps={{ onItemMove }} />)

      expect(row('report').draggable).toBe(false)
      await user.tab()
      await user.keyboard('{Control>}x{/Control}')
      expect(row('report')).not.toHaveAttribute('data-moving')
      expect(grid()).not.toHaveAttribute('data-moving')
      await user.keyboard('{ArrowDown}{Control>}v{/Control}')
      expect(onItemMove).not.toHaveBeenCalled()
    })

    it('makes the row draggable with allowMove, or only its ItemHandle when it has one', async () => {
      const first = await render(<Files rootProps={{ allowMove: true }} />)
      expect(row('report').draggable).toBe(true)
      first.unmount()

      await render(<Files rootProps={{ allowMove: true }} options={{ handle: true }} />)
      expect(handle('report').draggable).toBe(true)
      expect(handle('report')).toHaveAttribute('aria-hidden', 'true')
      expect(row('report').draggable).toBe(false)
    })

    it('buttons in a draggable row still work', async () => {
      const onClick = vi.fn()
      const extra = {
        notes: (
          <button type="button" onClick={onClick}>
            Rename
          </button>
        ),
      }
      const { user } = await render(<Files rootProps={{ allowMove: true }} options={{ extra }} />)

      await user.click(button('Rename'))
      expect(onClick).toHaveBeenCalledTimes(1)
      expect(button('Rename')).toHaveFocus()
    })

    it.skipIf(isJSDOM)(
      'takes the drop position from the halves of the row on the block axis, with the drop reason',
      async () => {
        const onItemMove = vi.fn()
        await render(<Files rootProps={{ allowMove: true, onItemMove }} />)

        await dragRow(content('report'), content('photo'), 'start')
        expect(onItemMove).toHaveBeenCalledTimes(1)
        expect(onItemMove.mock.calls[0][0]).toEqual({
          items: ['report'],
          target: 'photo',
          position: 'before',
        })
        expect(onItemMove.mock.calls[0][1].reason).toBe('drop')
        await dragRow(content('report'), content('photo'), 'end')
        expect(onItemMove.mock.calls.at(-1)![0]).toMatchObject({
          target: 'photo',
          position: 'after',
        })
      },
    )

    it.skipIf(isJSDOM)('marks the row under the drag with data-drop-target', async () => {
      await render(<Files rootProps={{ allowMove: true }} />)

      const transfer = await startDrag(content('report'))
      expect(row('report')).toHaveAttribute('data-dragging')
      await dragOver(content('photo'), 'start', transfer)
      expect(row('photo')).toHaveAttribute('data-drop-target', 'before')
      await dragOver(content('budget'), 'end', transfer)
      expect(row('budget')).toHaveAttribute('data-drop-target', 'after')
      expect(row('photo')).not.toHaveAttribute('data-drop-target')
    })

    it.skipIf(isJSDOM)(
      'takes the drop position from the inline halves in the wrapped layout',
      async () => {
        const onItemMove = vi.fn()
        await render(
          <Files
            rows={EIGHT}
            rootProps={{
              allowMove: true,
              onItemMove,
              layout: 'grid',
              style: { display: 'grid', gridTemplateColumns: 'repeat(3, 120px)' },
            }}
          />,
        )

        await dragRow(content('c0'), content('c1'), 'start', 'x')
        expect(onItemMove.mock.calls.at(-1)![0]).toMatchObject({
          target: 'c1',
          position: 'before',
        })
        await dragRow(content('c0'), content('c1'), 'end', 'x')
        expect(onItemMove.mock.calls.at(-1)![0]).toMatchObject({
          target: 'c1',
          position: 'after',
        })
      },
    )

    it.skipIf(isJSDOM)('drags only from ItemHandle when one is rendered', async () => {
      const onItemMove = vi.fn()
      await render(<Files rootProps={{ allowMove: true, onItemMove }} options={{ handle: true }} />)

      await dragRow(content('report'), content('photo'), 'end')
      expect(onItemMove).not.toHaveBeenCalled()
      await dragRow(handle('report'), content('photo'), 'end')
      expect(onItemMove).toHaveBeenCalledTimes(1)
      expect(onItemMove.mock.calls[0][0]).toMatchObject({ items: ['report'], target: 'photo' })
    })

    it.skipIf(isJSDOM)('does not drop a row onto itself', async () => {
      const onItemMove = vi.fn()
      await render(<Files rootProps={{ allowMove: true, onItemMove }} />)

      await dragRow(content('notes'), content('notes'), 'end')
      expect(onItemMove).not.toHaveBeenCalled()
      await dragRow(content('notes'), content('photo'), 'end')
      expect(onItemMove).toHaveBeenCalledTimes(1)
    })
  })

  describe('announcements', () => {
    it('stays silent when the app refuses a controlled selection', async () => {
      const onValueChange = vi.fn((_value, details) => {
        if (customElements.get('hamur-grid-list')) details.cancel()
      })
      const { user } = await render(
        <Files rootProps={{ selectable: true, value: 'report', onValueChange }} />,
      )

      await user.click(content('notes'))
      await settle()
      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(selected()).toEqual(['report'])
      expect(announced()).toBe('')
    })

    it('announces the remaining selection when a disabled row stays selected', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Files
          rootProps={{ selectable: true, multiple: true, defaultValue: ['budget'], onValueChange }}
          options={{ disabled: ['budget'] }}
        />,
      )

      await focus(row('report'))
      await user.keyboard('{Control>}aa{/Control}')
      expect(onValueChange.mock.calls.at(-1)?.[0]).toEqual(['budget'])
      await waitFor(() => expect(announced()).toBe('1 item selected'))
    })

    it('announces a row selected and not selected', async () => {
      const { user } = await render(<Files rootProps={{ selectable: true, multiple: true }} />)

      await settle()
      expect(announced()).toBe('')
      await user.click(content('report'))
      await waitFor(() => {
        expect(announced()).toBe('Report.pdf selected')
      })
      await user.click(content('report'))
      await waitFor(() => {
        expect(announced()).toBe('Report.pdf not selected')
      })
    })

    it('announces only the newly selected row in a single list', async () => {
      const { user } = await render(
        <Files rootProps={{ selectable: true, defaultValue: 'notes' }} />,
      )

      await user.click(content('photo'))
      await waitFor(() => {
        expect(announced()).toBe('Photo.png selected')
      })
    })

    it('announces the selected count after a range', async () => {
      const { user } = await render(<Files rootProps={{ selectable: true, multiple: true }} />)

      await user.tab()
      await user.keyboard(' ')
      await waitFor(() => {
        expect(announced()).toBe('Report.pdf selected')
      })
      await user.keyboard('{Shift>}{ArrowDown}{ArrowDown}{/Shift}')
      await waitFor(() => {
        expect(announced()).toBe('3 items selected')
      })
    })

    it.each([{ modifier: 'Control' }, { modifier: 'Meta' }])(
      'announces $modifier+A selecting and clearing every row',
      async ({ modifier }) => {
        const { user } = await render(
          <Files
            rootProps={{ selectable: true, multiple: true }}
            options={{ disabled: ['budget'] }}
          />,
        )

        await user.tab()
        await user.keyboard(`{${modifier}>}a{/${modifier}}`)
        await waitFor(() => {
          expect(announced()).toBe('4 items selected')
        })
        await user.keyboard(`{${modifier}>}a{/${modifier}}`)
        await waitFor(() => {
          expect(announced()).toBe('Selection cleared')
        })
      },
    )

    it('announces a move cut, moved and canceled', async () => {
      const { user } = await render(<Files rootProps={{ allowMove: true }} />)

      await user.tab()
      await user.keyboard('{Control>}x{/Control}')
      await waitFor(() => {
        expect(announced()).toBe('Report.pdf ready to move')
      })
      await user.keyboard('{ArrowDown}{ArrowDown}{Control>}v{/Control}')
      await waitFor(() => {
        expect(announced()).toBe('Report.pdf moved after Photo.png')
      })
      await user.keyboard('{End}{Control>}x{/Control}{Home}{Control>}v{/Control}')
      await waitFor(() => {
        expect(announced()).toBe('Slides.key moved before Report.pdf')
      })
      await user.keyboard('{Control>}x{/Control}{Escape}')
      await waitFor(() => {
        expect(announced()).toBe('Move canceled')
      })
    })

    it('announces the count of several moved rows', async () => {
      const { user } = await render(
        <Files
          rootProps={{
            allowMove: true,
            selectable: true,
            multiple: true,
            defaultValue: ['report', 'notes'],
          }}
        />,
      )

      await user.tab()
      await user.keyboard('{Control>}x{/Control}')
      await waitFor(() => {
        expect(announced()).toBe('2 items ready to move')
      })
      await user.keyboard('{End}{Control>}v{/Control}')
      await waitFor(() => {
        expect(announced()).toBe('2 items moved after Slides.key')
      })
    })

    it('changes the region text when the same text is announced twice', async () => {
      const { user } = await render(
        <Files rootProps={{ allowMove: true, labels: { cutOne: 'Busy', moveCanceled: 'Busy' } }} />,
      )

      await user.tab()
      await user.keyboard('{Control>}x{/Control}')
      await waitFor(() => {
        expect(announced()).toBe('Busy')
      })
      await settle()
      const records: MutationRecord[] = []
      const observer = new MutationObserver((list) => records.push(...list))
      observer.observe(status(), { subtree: true, childList: true, characterData: true })
      onTestFinished(() => observer.disconnect())

      await user.keyboard('{Escape}')
      await settle()
      records.push(...observer.takeRecords())
      expect(records.length).toBeGreaterThan(0)
      expect(announced()).toBe('Busy')
    })

    it('is silent for a controlled value change', async () => {
      const { user, setProps } = await render(
        <Files rootProps={{ selectable: true, value: 'report' }} />,
      )

      await user.tab()
      await setProps({ rootProps: { selectable: true, value: 'photo' } })
      expect(selected()).toEqual(['photo'])
      await settle()
      expect(announced()).toBe('')
    })
  })

  describe('prop: labels', () => {
    it('replaces a text', async () => {
      const { user } = await render(
        <Files rootProps={{ selectable: true, labels: { selected: '{name} picked' } }} />,
      )

      await user.click(content('notes'))
      await waitFor(() => {
        expect(announced()).toBe('Notes.txt picked')
      })
    })

    it('an empty text is silent', async () => {
      const { user } = await render(
        <Files rootProps={{ selectable: true, labels: { selected: '' } }} />,
      )

      await user.click(content('notes'))
      expect(selected()).toEqual(['notes'])
      await settle()
      expect(announced()).toBe('')
    })

    it('uses the singular key for one item and the plural key for several', async () => {
      const labels = { cut: '{count} cut', cutOne: '{name} alone' }
      const { user } = await render(
        <Files
          rootProps={{
            allowMove: true,
            selectable: true,
            multiple: true,
            defaultValue: ['photo', 'budget'],
            labels,
          }}
        />,
      )

      await user.tab()
      expect(row('photo')).toHaveFocus()
      await user.keyboard('{Control>}x{/Control}')
      await waitFor(() => {
        expect(announced()).toBe('2 cut')
      })
      await user.keyboard('{Escape}{Home}{Control>}x{/Control}')
      await waitFor(() => {
        expect(announced()).toBe('Report.pdf alone')
      })
    })
  })

  describe('composition', () => {
    it("a row rendered as ContextMenu.Trigger opens its menu on contextmenu, and the menu's arrow keys do not move rows", async () => {
      const { user } = await render(
        <GridList.Root aria-label="Files" data-testid="grid">
          <ContextMenu.Root>
            <GridList.Item value="report" data-testid="row-report" render={<ContextMenu.Trigger />}>
              <GridList.ItemContent data-testid="content-report">
                <GridList.ItemText>Report.pdf</GridList.ItemText>
              </GridList.ItemContent>
            </GridList.Item>
            <ContextMenu.Portal>
              <ContextMenu.Positioner>
                <ContextMenu.Popup data-testid="context-menu">
                  <ContextMenu.Item>Rename</ContextMenu.Item>
                  <ContextMenu.Item>Delete</ContextMenu.Item>
                </ContextMenu.Popup>
              </ContextMenu.Positioner>
            </ContextMenu.Portal>
          </ContextMenu.Root>
          {renderRows(['notes', 'photo'])}
        </GridList.Root>,
      )

      expect(row('report')).toHaveAttribute('role', 'row')
      expect(screen.queryByTestId('context-menu')).toBe(null)
      await user.tab()
      expect(row('report')).toHaveFocus()
      await fireEvent.contextMenu(row('report'), { clientX: 10, clientY: 10, button: 2 })
      const popup = await screen.findByTestId('context-menu')
      await waitFor(() => {
        expect(popup.contains(document.activeElement)).toBe(true)
      })
      await user.keyboard('{ArrowDown}')
      expect(popup.contains(document.activeElement)).toBe(true)
      expect(row('notes')).not.toHaveFocus()
    })

    it('a Menu trigger inside a row opens without selecting the row', async () => {
      const onValueChange = vi.fn()
      const onAction = vi.fn()
      const menu = (
        <Menu.Root>
          <Menu.Trigger>Actions</Menu.Trigger>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup data-testid="menu">
                <Menu.Item>Rename</Menu.Item>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      )
      const { user } = await render(
        <Files
          rootProps={{ selectable: true, onValueChange }}
          options={{ extra: { notes: menu }, itemProps: { notes: { onAction } } }}
        />,
      )

      await user.click(button('Actions'))
      expect(await screen.findByTestId('menu')).toBeInTheDocument()
      expect(onValueChange).not.toHaveBeenCalled()
      expect(onAction).not.toHaveBeenCalled()
      expect(selected()).toEqual([])
    })
  })

  describe('server rendering', () => {
    it('the server markup has tabindex="0" only on the selected row', async () => {
      await renderToString(<Files rootProps={{ selectable: true, defaultValue: 'photo' }} />)

      expect(withAttribute('tabindex', '0')).toEqual(['photo'])
    })

    it('hydrates without a mismatch and then makes the first row the tab stop', async () => {
      const { hydrate } = await renderToString(<Files />)

      expect(withAttribute('tabindex', '0')).toEqual([])
      await hydrate()
      await waitFor(() => {
        expect(withAttribute('tabindex', '0')).toEqual(['report'])
      })
    })
  })

  describe('development warnings', () => {
    it('does not warn for a named list whose items have one ItemContent each', async () => {
      await expect(async () => {
        await render(<Files />)
        await wait(20)
      }).not.toWarnDev()
    })

    it('warns when the list has no accessible name', async () => {
      await expect(async () => {
        await render(<GridList.Root>{renderRows(['report'])}</GridList.Root>)
        await wait(20)
      }).toWarnDev('GridList')
    })

    it.each([
      {
        name: 'no ItemContent',
        children: 'Report.pdf',
      },
      {
        name: 'two ItemContent parts',
        children: [
          <GridList.ItemContent key="a">Report.pdf</GridList.ItemContent>,
          <GridList.ItemContent key="b">Again</GridList.ItemContent>,
        ],
      },
      {
        name: 'an element beside its ItemContent',
        children: [
          <GridList.ItemContent key="a">Report.pdf</GridList.ItemContent>,
          <span key="b">Beside</span>,
        ],
      },
    ])('warns for an Item with $name', async ({ children }) => {
      await expect(async () => {
        await render(
          <GridList.Root aria-label="Files">
            <GridList.Item value="report">{children}</GridList.Item>
          </GridList.Root>,
        )
        await wait(20)
      }).toWarnDev('ItemContent')
    })

    it('warns for a virtualized wrapped layout without columns', async () => {
      await expect(async () => {
        await render(
          <GridList.Root aria-label="Files" layout="grid" virtualized items={['report']}>
            <GridList.Item value="report" index={0}>
              <GridList.ItemContent>Report.pdf</GridList.ItemContent>
            </GridList.Item>
          </GridList.Root>,
        )
        await wait(20)
      }).toWarnDev('columns')
    })
  })
})
