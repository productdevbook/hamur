import * as React from 'react'
import { describe, expect, it, vi } from 'vitest'
import { Treegrid } from '@base-ui/react/treegrid'
import { DirectionProvider } from '@base-ui/react/direction-provider'
import { createRenderer } from '#test-utils'
import { act, fireEvent, screen, waitFor } from '@mui/internal-test-utils'
import {
  CHILDREN,
  FILES,
  Files,
  MANY,
  Windowed,
  announced,
  button,
  cell,
  check,
  deferred,
  focus,
  nameOf,
  open,
  queryRow,
  queryToggle,
  renderRow,
  row,
  rows,
  selected,
  settle,
  tabStops,
  table,
  toggle,
} from './fixtures'

/**
 * The behavior tests of Treegrid. Upstream has no treegrid, so this file is the spec
 * (`docs/design/log/treegrid-research.md`, section 7 and its decision): it is written once in the
 * neutral form and runs on every adapter that has the component.
 *
 * Rows and cells are found by `data-testid` (`row-<value>`, `cell-<value>-<column>`, the header
 * row is `head`). The default columns are Name (the RowHeader, with the RowToggle) and Size.
 */

const SRC_OPEN = { defaultExpanded: ['src'] }
const MULTIPLE = { selectable: true, multiple: true }

describe('<Treegrid />', () => {
  const { render } = createRenderer()

  describe('ARIA', () => {
    it('renders treegrid, rowgroup, row, columnheader, rowheader and gridcell roles', async () => {
      await render(<Files rootProps={SRC_OPEN} />)
      expect(table()).toHaveAttribute('role', 'treegrid')
      expect(screen.getByTestId('header')).toHaveAttribute('role', 'rowgroup')
      expect(screen.getByTestId('body')).toHaveAttribute('role', 'rowgroup')
      expect(row('src')).toHaveAttribute('role', 'row')
      expect(cell('head', 'name')).toHaveAttribute('role', 'columnheader')
      expect(cell('head', 'name')).toHaveAttribute('scope', 'col')
      expect(cell('src', 'name')).toHaveAttribute('role', 'rowheader')
      expect(cell('src', 'name')).toHaveAttribute('scope', 'row')
      expect(cell('src', 'size')).toHaveAttribute('role', 'gridcell')
    })

    it('renders the visible rows in tree order', async () => {
      await render(<Files rootProps={{ defaultExpanded: ['src', 'lib'] }} />)
      expect(rows()).toEqual(['src', 'app', 'lib', 'util', 'docs', 'test', 'readme'])
    })

    it('writes level, position and size on every body row', async () => {
      await render(<Files rootProps={SRC_OPEN} />)
      expect(row('src')).toHaveAttribute('aria-level', '1')
      expect(row('src')).toHaveAttribute('aria-posinset', '1')
      expect(row('src')).toHaveAttribute('aria-setsize', '4')
      expect(row('lib')).toHaveAttribute('aria-level', '2')
      expect(row('lib')).toHaveAttribute('aria-posinset', '2')
      expect(row('lib')).toHaveAttribute('aria-setsize', '2')
      expect(row('readme')).toHaveAttribute('aria-posinset', '4')
    })

    it('writes no level, position or size on header rows', async () => {
      await render(<Files />)
      expect(row('head')).not.toHaveAttribute('aria-level')
      expect(row('head')).not.toHaveAttribute('aria-posinset')
      expect(row('head')).not.toHaveAttribute('aria-expanded')
      expect(row('head')).not.toHaveAttribute('tabindex')
    })

    it('writes aria-expanded on parents only, a parent whose children are not loaded included', async () => {
      await render(<Files rootProps={SRC_OPEN} />)
      expect(row('src')).toHaveAttribute('aria-expanded', 'true')
      expect(row('lib')).toHaveAttribute('aria-expanded', 'false')
      expect(row('docs')).toHaveAttribute('aria-expanded', 'false')
      expect(row('readme')).not.toHaveAttribute('aria-expanded')
      expect(row('app')).not.toHaveAttribute('aria-expanded')
    })

    it('sets --treegrid-row-level on the row header', async () => {
      await render(<Files rootProps={SRC_OPEN} />)
      expect(cell('src', 'name').style.getPropertyValue('--treegrid-row-level')).toBe('1')
      expect(cell('lib', 'name').style.getPropertyValue('--treegrid-row-level')).toBe('2')
    })

    it('labels the treegrid by its Caption, and keeps a passed aria-label over it', async () => {
      const { setProps } = await render(<Files />)
      expect(table()).toHaveAttribute('aria-labelledby', screen.getByTestId('caption').id)
      await setProps({ rootProps: { 'aria-label': 'Project' } })
      expect(table()).toHaveAttribute('aria-label', 'Project')
      expect(table()).not.toHaveAttribute('aria-labelledby')
    })

    it('sets aria-selected on every selectable body row only when selectable', async () => {
      const { setProps } = await render(
        <Files rootProps={{ selectable: true, defaultValue: 'docs' }} />,
      )
      expect(row('src')).toHaveAttribute('aria-selected', 'false')
      expect(row('docs')).toHaveAttribute('aria-selected', 'true')
      expect(row('head')).not.toHaveAttribute('aria-selected')
      await setProps({ rootProps: { selectable: false, defaultValue: 'docs' } })
      expect(row('src')).not.toHaveAttribute('aria-selected')
      expect(row('docs')).not.toHaveAttribute('aria-selected')
    })

    it('sets aria-multiselectable with multiple', async () => {
      await render(<Files rootProps={MULTIPLE} />)
      expect(table()).toHaveAttribute('aria-multiselectable', 'true')
    })

    it('sets aria-disabled on a disabled row', async () => {
      await render(<Files rootProps={{ isItemDisabled: (item: string) => item === 'test' }} />)
      expect(row('test')).toHaveAttribute('aria-disabled', 'true')
      expect(row('docs')).not.toHaveAttribute('aria-disabled')
    })

    it('renders the RowToggle on parents only unless keepMounted, hidden from assistive technology', async () => {
      const { setProps } = await render(<Files rootProps={SRC_OPEN} />)
      expect(toggle('src')).toHaveAttribute('aria-hidden', 'true')
      expect(toggle('src')).toHaveAttribute('data-expanded')
      expect(toggle('lib')).not.toHaveAttribute('data-expanded')
      expect(queryToggle('readme')).toBe(null)
      await setProps({ options: { keepToggles: true } })
      expect(toggle('readme')).toHaveAttribute('data-leaf')
    })

    it('writes aria-rowcount and aria-rowindex when virtualized', async () => {
      await render(<Windowed />)
      expect(table()).toHaveAttribute('aria-rowcount', String(MANY.length + 1))
      expect(row('head')).toHaveAttribute('aria-rowindex', '1')
      expect(row('f0')).toHaveAttribute('aria-rowindex', '2')
      expect(row('f0')).toHaveAttribute('aria-posinset', '1')
      expect(row('f0')).toHaveAttribute('aria-setsize', String(MANY.length))
    })

    it('renders Empty while there are no items', async () => {
      const { setProps } = await render(<Files items={[]} empty />)
      expect(screen.getByTestId('empty')).toBeVisible()
      expect(table()).toHaveAttribute('data-empty')
      await setProps({ items: FILES })
      expect(screen.queryByTestId('empty')).toBe(null)
    })
  })

  describe('focus', () => {
    it('puts the one tab stop on the first row', async () => {
      await render(<Files rootProps={SRC_OPEN} />)
      expect(tabStops()).toEqual(['row-src'])
      expect(row('app')).toHaveAttribute('tabindex', '-1')
    })

    it('puts the tab stop on the first selected row', async () => {
      await render(<Files rootProps={{ selectable: true, defaultValue: 'test' }} />)
      expect(tabStops()).toEqual(['row-test'])
    })

    it('Tab enters on the tab stop and leaves the treegrid', async () => {
      const { user } = await render(<Files before />)
      await focus(button('Before'))
      await user.keyboard('{Tab}')
      expect(row('src')).toHaveFocus()
      await user.keyboard('{Tab}')
      expect(button('After')).toHaveFocus()
    })

    it('remembers the last focused row as the tab stop', async () => {
      const { user } = await render(<Files />)
      await focus(row('src'))
      await user.keyboard('{ArrowDown}{ArrowDown}')
      expect(row('test')).toHaveFocus()
      expect(tabStops()).toEqual(['row-test'])
    })

    it('sets data-highlighted on the focused row and cell', async () => {
      const { user } = await render(<Files />)
      await focus(row('src'))
      expect(row('src')).toHaveAttribute('data-highlighted')
      await user.keyboard('{ArrowRight}{ArrowRight}')
      expect(cell('src', 'name')).toHaveFocus()
      expect(cell('src', 'name')).toHaveAttribute('data-highlighted')
    })
  })

  describe('keyboard on rows', () => {
    it('does not sort the same rows on each arrow', async () => {
      const { user } = await render(<Files />)
      await focus(row('src'))
      await user.keyboard('{ArrowDown}')
      const compare = vi.spyOn(row('docs'), 'compareDocumentPosition')
      try {
        await user.keyboard('{ArrowDown}')
        expect(row('test')).toHaveFocus()
        expect(compare).not.toHaveBeenCalled()
      } finally {
        compare.mockRestore()
      }
    })

    it('Down and Up move between visible rows, with no wrap', async () => {
      const { user } = await render(<Files rootProps={SRC_OPEN} />)
      await focus(row('src'))
      await user.keyboard('{ArrowUp}')
      expect(row('src')).toHaveFocus()
      await user.keyboard('{ArrowDown}')
      expect(row('app')).toHaveFocus()
      await user.keyboard('{ArrowDown}{ArrowDown}')
      expect(row('docs')).toHaveFocus()
      await user.keyboard('{ArrowUp}')
      expect(row('lib')).toHaveFocus()
    })

    it('Home and End go to the first and last row', async () => {
      const { user } = await render(<Files rootProps={SRC_OPEN} />)
      await focus(row('app'))
      await user.keyboard('{End}')
      expect(row('readme')).toHaveFocus()
      await user.keyboard('{Home}')
      expect(row('src')).toHaveFocus()
      await user.keyboard('{Control>}{End}{/Control}')
      expect(row('readme')).toHaveFocus()
    })

    it('Right expands a collapsed parent, then moves to the first cell', async () => {
      const onExpandedChange = vi.fn()
      const { user } = await render(<Files rootProps={{ onExpandedChange }} />)
      await focus(row('src'))
      await user.keyboard('{ArrowRight}')
      expect(onExpandedChange).toHaveBeenCalledTimes(1)
      expect(onExpandedChange.mock.calls[0][0]).toEqual(['src'])
      expect(onExpandedChange.mock.calls[0][1].reason).toBe('keyboard')
      expect(row('src')).toHaveAttribute('aria-expanded', 'true')
      expect(row('src')).toHaveFocus()
      await user.keyboard('{ArrowRight}')
      expect(cell('src', 'name')).toHaveFocus()
    })

    it('Right on a leaf moves to the first cell', async () => {
      const { user } = await render(<Files />)
      await focus(row('readme'))
      await user.keyboard('{ArrowRight}')
      expect(cell('readme', 'name')).toHaveFocus()
    })

    it('Left collapses an expanded row, then moves to the parent row', async () => {
      const { user } = await render(<Files rootProps={SRC_OPEN} />)
      await focus(row('lib'))
      await user.keyboard('{ArrowLeft}')
      expect(row('src')).toHaveFocus()
      await user.keyboard('{ArrowLeft}')
      expect(row('src')).toHaveAttribute('aria-expanded', 'false')
      expect(queryRow('lib')).toBe(null)
      await user.keyboard('{ArrowLeft}')
      expect(row('src')).toHaveFocus()
    })

    it('swaps Right and Left in right-to-left', async () => {
      const { user } = await render(
        <DirectionProvider direction="rtl">
          <Files />
        </DirectionProvider>,
      )
      await focus(row('src'))
      await user.keyboard('{ArrowLeft}')
      expect(row('src')).toHaveAttribute('aria-expanded', 'true')
      await user.keyboard('{ArrowRight}')
      expect(row('src')).toHaveAttribute('aria-expanded', 'false')
    })

    it('* expands every sibling of the focused row', async () => {
      const { user } = await render(<Files />)
      await focus(row('src'))
      await user.keyboard('*')
      expect(row('src')).toHaveAttribute('aria-expanded', 'true')
      expect(row('test')).toHaveAttribute('aria-expanded', 'true')
      expect(row('lib')).toHaveAttribute('aria-expanded', 'false')
    })

    it('Enter runs the row onAction, else toggles a parent', async () => {
      const onAction = vi.fn()
      const { user } = await render(<Files options={{ rowProps: { readme: { onAction } } }} />)
      await focus(row('readme'))
      await user.keyboard('{Enter}')
      expect(onAction).toHaveBeenCalledTimes(1)
      await focus(row('src'))
      await user.keyboard('{Enter}')
      expect(row('src')).toHaveAttribute('aria-expanded', 'true')
    })

    it('typeahead moves to the next row whose name starts with the typed text', async () => {
      const { user } = await render(<Files />)
      await focus(row('src'))
      await user.keyboard('t')
      expect(row('test')).toHaveFocus()
      await new Promise((resolve) => {
        setTimeout(resolve, 800)
      })
      await user.keyboard('re')
      expect(row('readme')).toHaveFocus()
    })

    it('a disabled row takes focus and moves but does not expand', async () => {
      const { user } = await render(
        <Files rootProps={{ isItemDisabled: (item: string) => item === 'src' }} />,
      )
      await focus(row('src'))
      await user.keyboard('{ArrowRight}')
      expect(row('src')).toHaveAttribute('aria-expanded', 'false')
      expect(cell('src', 'name')).toHaveFocus()
      await user.keyboard('{ArrowLeft}{ArrowDown}')
      expect(row('docs')).toHaveFocus()
    })
  })

  describe('keyboard on cells', () => {
    it('Right and Left move along the row; Left from the first cell goes to the row', async () => {
      const { user } = await render(<Files />)
      await focus(cell('src', 'name'))
      await user.keyboard('{ArrowRight}')
      expect(cell('src', 'size')).toHaveFocus()
      await user.keyboard('{ArrowRight}')
      expect(cell('src', 'size')).toHaveFocus()
      await user.keyboard('{ArrowLeft}{ArrowLeft}')
      expect(row('src')).toHaveFocus()
    })

    it('Up and Down keep the column, into the header row too', async () => {
      const { user } = await render(<Files rootProps={SRC_OPEN} />)
      await focus(cell('src', 'size'))
      await user.keyboard('{ArrowDown}')
      expect(cell('app', 'size')).toHaveFocus()
      await user.keyboard('{ArrowUp}{ArrowUp}')
      expect(cell('head', 'size')).toHaveFocus()
    })

    it('Home and End go to the first and last cell; Ctrl+End keeps the column on the last row', async () => {
      const { user } = await render(<Files />)
      await focus(cell('docs', 'size'))
      await user.keyboard('{Home}')
      expect(cell('docs', 'name')).toHaveFocus()
      await user.keyboard('{End}')
      expect(cell('docs', 'size')).toHaveFocus()
      await user.keyboard('{Control>}{End}{/Control}')
      expect(cell('readme', 'size')).toHaveFocus()
    })

    it('Enter on a cell with controls enters them; F2 and Escape come back', async () => {
      const { user } = await render(<Files options={{ actions: true }} />)
      await focus(cell('src', 'actions'))
      await user.keyboard('{Enter}')
      expect(open('src')).toHaveFocus()
      await user.keyboard('{Escape}')
      expect(cell('src', 'actions')).toHaveFocus()
      await user.keyboard('{F2}')
      expect(open('src')).toHaveFocus()
      await user.keyboard('{F2}')
      expect(cell('src', 'actions')).toHaveFocus()
    })

    it('Tab from a row goes to its controls, then out; Shift+Tab comes back to the row', async () => {
      const { user } = await render(<Files options={{ actions: true }} />)
      await focus(row('src'))
      await user.keyboard('{Tab}')
      expect(open('src')).toHaveFocus()
      await user.keyboard('{Tab}')
      expect(screen.getByTestId('delete-src')).toHaveFocus()
      await user.keyboard('{Shift>}{Tab}{Tab}{/Shift}')
      expect(row('src')).toHaveFocus()
      await user.keyboard('{Tab}{Tab}{Tab}')
      expect(button('After')).toHaveFocus()
    })
  })

  describe('selection', () => {
    it('Space toggles the row; selection never follows focus', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Files rootProps={{ selectable: true, onValueChange }} />)
      await focus(row('src'))
      await user.keyboard('{ArrowDown}')
      expect(onValueChange).toHaveBeenCalledTimes(0)
      await user.keyboard(' ')
      expect(onValueChange.mock.calls[0][0]).toBe('docs')
      expect(row('docs')).toHaveAttribute('aria-selected', 'true')
    })

    it('a press selects the row and focuses the pressed cell', async () => {
      const { user } = await render(<Files rootProps={{ selectable: true }} />)
      await user.click(cell('test', 'size'))
      expect(selected()).toEqual(['test'])
      expect(cell('test', 'size')).toHaveFocus()
    })

    it('a press runs onAction without selectOnPress', async () => {
      const onAction = vi.fn()
      const { user } = await render(
        <Files
          rootProps={{ selectable: true, selectOnPress: false }}
          options={{ rowProps: { test: { onAction } } }}
        />,
      )
      await user.click(cell('test', 'size'))
      expect(onAction).toHaveBeenCalledTimes(1)
      expect(selected()).toEqual([])
    })

    it('discards the anchor of a refused controlled press', async () => {
      const onValueChange = vi.fn((_value, details) => {
        if (customElements.get('hamur-treegrid')) details.cancel()
      })
      const rootProps = { ...MULTIPLE, value: [], onValueChange }
      const { user } = await render(<Files rootProps={rootProps} />)
      await user.click(cell('src', 'size'))
      await user.keyboard('{Shift>}')
      await user.click(cell('test', 'size'))
      await user.keyboard('{/Shift}')
      expect(onValueChange.mock.calls[1][0]).toEqual(['test'])
    })

    it('Shift+Down extends the selection and Ctrl+A selects every row', async () => {
      const { user } = await render(<Files rootProps={MULTIPLE} />)
      await focus(row('src'))
      await user.keyboard(' {Shift>}{ArrowDown}{ArrowDown}{/Shift}')
      expect(selected()).toEqual(['src', 'docs', 'test'])
      expect(row('test')).toHaveFocus()
      await user.keyboard('{Control>}a{/Control}')
      expect(selected()).toEqual(['src', 'docs', 'test', 'readme'])
    })

    it('a RowCheckbox press toggles its row and the SelectAllCheckbox selects all', async () => {
      const { user } = await render(
        <Files rootProps={MULTIPLE} options={{ checkbox: true, selectAll: true }} />,
      )
      await user.click(check('docs'))
      expect(check('docs')).toHaveAttribute('aria-checked', 'true')
      expect(check('all')).toHaveAttribute('aria-checked', 'mixed')
      await user.click(check('all'))
      expect(check('all')).toHaveAttribute('aria-checked', 'true')
      expect(selected()).toEqual(['src', 'docs', 'test', 'readme'])
    })

    it('with cascade, a parent is mixed while some descendants are checked and selected when all are', async () => {
      const { user } = await render(
        <Files
          rootProps={{ ...MULTIPLE, cascade: true, defaultExpanded: ['src', 'lib'] }}
          options={{ checkbox: true }}
        />,
      )
      await user.click(check('app'))
      expect(check('src')).toHaveAttribute('aria-checked', 'mixed')
      expect(row('src')).toHaveAttribute('aria-selected', 'false')
      await user.click(check('util'))
      expect(check('lib')).toHaveAttribute('aria-checked', 'true')
      expect(check('src')).toHaveAttribute('aria-checked', 'true')
      expect(row('src')).toHaveAttribute('aria-selected', 'true')
    })
  })

  describe('expansion', () => {
    it('a RowToggle press toggles its row without selecting it', async () => {
      const { user } = await render(<Files rootProps={{ selectable: true }} />)
      await user.click(toggle('src'))
      expect(row('src')).toHaveAttribute('aria-expanded', 'true')
      expect(selected()).toEqual([])
      expect(cell('src', 'name')).toHaveFocus()
    })

    it('a press toggles the row with expandOnPress', async () => {
      const { user } = await render(<Files rootProps={{ expandOnPress: true }} />)
      await user.click(cell('src', 'size'))
      expect(row('src')).toHaveAttribute('aria-expanded', 'true')
    })

    it('focus in a collapsed row goes to the parent', async () => {
      const { user, setProps } = await render(
        <Files rootProps={{ expanded: ['src'], onExpandedChange: () => {} }} />,
      )
      await focus(row('app'))
      await setProps({ rootProps: { expanded: [], onExpandedChange: () => {} } })
      await settle()
      expect(queryRow('app')).toBe(null)
      expect(row('src')).toHaveFocus()
      await user.keyboard('{ArrowDown}')
      expect(row('docs')).toHaveFocus()
    })

    async function lazySelection(initial: Record<string, unknown> = {}) {
      const gate = deferred<string[]>()
      const load = vi.fn(() => gate.promise)
      const onValueChange = vi.fn()
      const rootProps = {
        ...MULTIPLE,
        cascade: true,
        cascadeValue: 'leaves',
        onValueChange,
        ...initial,
      }
      function LazyRows(props: { rootProps: Record<string, unknown> }) {
        const [children, setChildren] = React.useState<string[] | null>(null)
        return (
          <Files
            options={{ checkbox: true }}
            rootProps={{
              ...props.rootProps,
              getItemChildren: (id: string) => (id === 'docs' ? children : CHILDREN[id]),
              loadChildren: async () => {
                const result = await load()
                setChildren(result)
                return result
              },
            }}
          />
        )
      }
      const { user, setProps } = await render(<LazyRows rootProps={rootProps} />)
      return {
        load,
        onValueChange,
        parent: () => user.click(check('docs')),
        leaf: () => user.click(check('readme')),
        update: () => setProps({ rootProps: { ...rootProps, value: ['readme'] } }),
        disable: () => setProps({ rootProps: { ...rootProps, disabled: true } }),
        finish: async () => {
          await act(async () => {
            gate.resolve(['guide'])
          })
          await settle()
        },
      }
    }

    it('keeps a pending parent check when another leaf is checked', async () => {
      const pending = await lazySelection()
      await pending.parent()
      expect(pending.load).toHaveBeenCalledTimes(1)
      await pending.leaf()
      expect(pending.onValueChange.mock.lastCall?.[0]).toEqual(['readme'])
      await pending.finish()
      await waitFor(() => expect(pending.onValueChange).toHaveBeenCalledTimes(2))
      expect(pending.onValueChange.mock.lastCall?.[0]).toEqual(['guide', 'readme'])
    })

    it('does not select leaves when disabled during loading', async () => {
      const pending = await lazySelection()
      await pending.parent()
      expect(pending.load).toHaveBeenCalledTimes(1)
      await pending.disable()
      await pending.finish()
      expect(pending.onValueChange).not.toHaveBeenCalled()
    })

    it('adds loaded leaves to the latest controlled selection', async () => {
      const pending = await lazySelection({ value: [] })
      await pending.parent()
      expect(pending.load).toHaveBeenCalledTimes(1)
      await pending.update()
      await pending.finish()
      expect(pending.onValueChange.mock.lastCall?.[0]).toEqual(['guide', 'readme'])
    })

    it.each([
      { action: 'checks', before: ['docs'], after: ['docs', 'readme'] },
      { action: 'unchecks', before: ['docs', 'readme'], after: ['docs'] },
    ])('$action a leaf without loading a previously selected parent', async ({ before, after }) => {
      const pending = await lazySelection({ defaultValue: before })
      await pending.leaf()
      expect(pending.load).not.toHaveBeenCalled()
      expect(pending.onValueChange.mock.lastCall?.[0]).toEqual(after)
    })

    it('does not select an unloaded parent when loading leaves fails', async () => {
      const onValueChange = vi.fn()
      const loadChildren = vi.fn(async () => {
        throw new Error('Offline')
      })
      const { user } = await render(
        <Files
          rootProps={{
            ...MULTIPLE,
            cascade: true,
            cascadeValue: 'leaves',
            loadChildren,
            onValueChange,
          }}
        />,
      )
      await focus(row('docs'))
      await user.keyboard('{Control>}a{/Control}')
      await settle()
      expect(onValueChange).not.toHaveBeenCalled()
      expect(loadChildren).toHaveBeenCalled()
    })

    it('loads children: busy while loading, then expanded and announced', async () => {
      const load = deferred<readonly string[]>()
      function Lazy() {
        const [children, setChildren] = React.useState<Record<string, any>>(CHILDREN)
        return (
          <Treegrid.Root
            data-testid="table"
            aria-label="Files"
            items={FILES}
            getItemChildren={(item: string) => children[item]}
            itemToStringLabel={nameOf}
            loadChildren={async (item: string) => {
              const result = await load.promise
              setChildren((current) => ({ ...current, [item]: result }))
              return result
            }}
          >
            <Treegrid.Body>{(entry: any) => renderRow(entry)}</Treegrid.Body>
          </Treegrid.Root>
        )
      }
      const { user } = await render(<Lazy />)
      await focus(row('docs'))
      await user.keyboard('{ArrowRight}')
      expect(row('docs')).toHaveAttribute('aria-busy', 'true')
      expect(announced()).toBe('Loading docs')
      await act(async () => {
        load.resolve(['guide', 'api'])
      })
      await settle()
      expect(row('docs')).not.toHaveAttribute('aria-busy')
      expect(row('docs')).toHaveAttribute('aria-expanded', 'true')
      expect(rows()).toEqual(['src', 'docs', 'guide', 'api', 'test', 'readme'])
      expect(announced()).toBe('docs loaded, 2 items')
    })

    it('a parent that loads nothing becomes a leaf, announced as empty', async () => {
      await render(<Files rootProps={{ loadChildren: () => Promise.resolve([]) }} />)
      await focus(row('docs'))
      fireEvent.keyDown(row('docs'), { key: 'ArrowRight' })
      await settle()
      expect(row('docs')).not.toHaveAttribute('aria-expanded')
      expect(announced()).toBe('docs is empty')
    })

    it('reports a load error through onLoadChildrenError and the status', async () => {
      const onLoadChildrenError = vi.fn()
      const error = new Error('offline')
      await render(
        <Files rootProps={{ loadChildren: () => Promise.reject(error), onLoadChildrenError }} />,
      )
      await focus(row('docs'))
      fireEvent.keyDown(row('docs'), { key: 'ArrowRight' })
      await settle()
      expect(onLoadChildrenError).toHaveBeenCalledWith('docs', error)
      expect(row('docs')).toHaveAttribute('data-load-error')
      expect(announced()).toBe('docs could not be loaded')
    })
  })

  describe('sort', () => {
    it('a SortTrigger press calls onSortChange and the header carries aria-sort', async () => {
      const onSortChange = vi.fn()
      const { user } = await render(
        <Files rootProps={{ onSortChange }} options={{ sortable: true }} />,
      )
      await user.click(screen.getByTestId('sort-name'))
      expect(onSortChange.mock.calls[0][0]).toEqual({ column: 'name', direction: 'ascending' })
      expect(cell('head', 'name')).toHaveAttribute('aria-sort', 'ascending')
    })
  })

  describe('virtualized', () => {
    it('asks for a row that is not mounted and focuses it once it mounts', async () => {
      const onHighlighted = vi.fn()
      const { user } = await render(<Windowed onHighlighted={onHighlighted} />)
      await focus(row('f0'))
      await user.keyboard('{End}')
      expect(onHighlighted).toHaveBeenCalledWith('f99', 99)
      await settle()
      expect(row('f99')).toHaveFocus()
      expect(row('f99')).toHaveAttribute('aria-rowindex', '101')
    })
  })
})
