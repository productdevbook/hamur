import { describe, expect, it } from 'vitest'
import { createRenderer, isJSDOM } from '#test-utils'
import { screen, waitFor } from '@mui/internal-test-utils'
import { createVirtualizerHost } from '../../../../packages/ui-dom/src/virtualizer-host'
import {
  COLUMN_WIDTH,
  COUNT,
  ComboboxHost,
  DataTableHost,
  GridListHost,
  LABELS,
  ListboxHost,
  SELECT_ITEMS,
  SelectHost,
  TABLE_COLUMNS,
  TreeHost,
  VALUES,
  ZEBRA,
  byId,
  dataCell,
  focus,
  item,
  ported,
  queryDataCell,
  queryItem,
  scrollLeft,
  settle,
  useFixtureStyles,
  virtualizer,
} from './fixtures'

/**
 * The host components with a Virtualizer inside and no `onItemHighlighted`: Listbox, Combobox,
 * Select, Tree, Grid List and DataTable (`docs/design/log/virtualizer.md`, rows 8, 11, 37 to 40 and
 * "What changes in the host components"). The host publishes its collection; its Items read their
 * index from the Virtualizer; it answers its own highlight with `scrollToIndex`, so keys reach items
 * that are not mounted. Chromium only: every case needs layout.
 *
 * A host is "active" on an item the way it shows it: DOM focus (Listbox, Tree, Grid List, DataTable)
 * or `data-highlighted` (Combobox and Select, whose focus stays on the input or the popup).
 */

// 40 real key presses (Grid List) and 5 windowed scrolls (DataTable) take over 10 s with three browsers on one machine
const LOADED_TIMEOUT = 30_000

type User = {
  keyboard(keys: string): Promise<void>
  tab(options?: { shift?: boolean }): Promise<void>
  click(element: Element): Promise<void>
  hover(element: Element): Promise<void>
}

interface HostCase {
  name: string
  Fixture: (props: any) => any
  /** Brings the host to item 0, active. */
  start(user: User): Promise<void>
  /** The element that shows item `index` active. */
  target(index: number): HTMLElement | null
  mode: 'focus' | 'highlight'
  /** Keys from item 0 to the last item, and the element they reach. */
  toLast: string
  last(): HTMLElement | null
  /** Keys from the last item back to the first, and the element they reach. */
  toFirst: string
  first(): HTMLElement | null
  typeahead: boolean
}

const queryCell = (index: number) => queryDataCell(index, 0)

// Custom elements copy a template for each row instead of calling the child function.
function selectWindow(collection = SELECT_ITEMS) {
  const root = customElements.get('hamur-select') as any
  if (!root) return {}
  return {
    hostState: { collection, groups: null, columns: null, activeItem: null },
    ref(element: any) {
      if (!element || element.host) return
      element.innerHTML = `
        <style>
          hamur-virtualizer, hamur-virtualizer-spacer, hamur-virtualizer-window, .vt-item { display: block }
        </style>
        <template><hamur-select-item class="vt-item"><hamur-select-item-text></hamur-select-item-text></hamur-select-item></template>
      `
      element.renderItem = (
        row: HTMLElement,
        option: (typeof SELECT_ITEMS)[number],
        index: number,
      ) => {
        row.dataset.testid = `item-${index}`
        row.setAttribute('value', option.value)
        row.firstElementChild!.textContent = option.label
      }
      queueMicrotask(() => {
        const select = root.instanceOf(document.querySelector('hamur-select'))
        element.host = createVirtualizerHost({
          componentName: 'Select',
          itemAria: 'set',
          registry: select.api.virtualizer,
          getItemKey: (option) => option.value,
        })
      })
    },
  }
}

const HOSTS: HostCase[] = [
  {
    name: 'Listbox',
    Fixture: ListboxHost,
    start: (user) => user.tab(),
    target: queryItem,
    mode: 'focus',
    toLast: '{End}',
    last: () => queryItem(COUNT - 1),
    toFirst: '{Home}',
    first: () => queryItem(0),
    typeahead: true,
  },
  {
    name: 'Combobox',
    Fixture: ComboboxHost,
    async start(user) {
      await user.click(byId('input'))
      await user.keyboard('{ArrowDown}')
    },
    target: queryItem,
    mode: 'highlight',
    // The input keeps Home and End for its caret; the arrows wrap through the input (`loopFocus`).
    toLast: '{ArrowUp}{ArrowUp}',
    last: () => queryItem(COUNT - 1),
    toFirst: '{ArrowDown}{ArrowDown}',
    first: () => queryItem(0),
    typeahead: false,
  },
  {
    name: 'Select',
    Fixture: SelectHost,
    async start(user) {
      await focus(byId('trigger'))
      await user.keyboard('{ArrowDown}')
      await waitFor(() => {
        expect(document.activeElement).toHaveAttribute('role', 'option')
      })
    },
    target: queryItem,
    mode: 'highlight',
    toLast: '{End}',
    last: () => queryItem(COUNT - 1),
    toFirst: '{Home}',
    first: () => queryItem(0),
    typeahead: true,
  },
  {
    name: 'Tree',
    Fixture: TreeHost,
    start: (user) => user.tab(),
    target: queryItem,
    mode: 'focus',
    toLast: '{End}',
    last: () => queryItem(COUNT - 1),
    toFirst: '{Home}',
    first: () => queryItem(0),
    typeahead: true,
  },
  {
    name: 'Grid List',
    Fixture: GridListHost,
    start: (user) => user.tab(),
    target: queryItem,
    mode: 'focus',
    toLast: '{End}',
    last: () => queryItem(COUNT - 1),
    toFirst: '{Home}',
    first: () => queryItem(0),
    typeahead: true,
  },
  {
    name: 'DataTable',
    Fixture: DataTableHost,
    start: (user) => user.tab(),
    target: queryCell,
    mode: 'focus',
    toLast: '{Control>}{End}{/Control}',
    last: () => queryDataCell(COUNT - 1, 2),
    toFirst: '{Control>}{Home}{/Control}',
    first: () => screen.queryByTestId('head-0'),
    typeahead: false,
  },
]

async function expectActive(host: HostCase, element: () => HTMLElement | null) {
  if (host.mode === 'focus') {
    await waitFor(() => {
      expect(element()).toHaveFocus()
    })
  } else {
    await waitFor(() => {
      expect(element()).toHaveAttribute('data-highlighted')
    })
  }
}

describe.skipIf(!ported || isJSDOM)('<Virtualizer /> in the hosts', () => {
  const { render } = createRenderer()
  useFixtureStyles()

  describe.each(HOSTS)('$name', (host) => {
    it('Home and End reach the first and last items, mounted and active', async () => {
      const { user } = await render(<host.Fixture />)
      await host.start(user)
      await expectActive(host, () => host.target(0))
      expect(host.last()).toBe(null)

      await user.keyboard(host.toLast)

      await expectActive(host, host.last)
      expect(host.last()!.isConnected).toBe(true)

      await user.keyboard(host.toFirst)

      await expectActive(host, host.first)
    })

    it('Page Down moves 10 items', async () => {
      const { user } = await render(<host.Fixture />)
      await host.start(user)
      await expectActive(host, () => host.target(0))

      await user.keyboard('{PageDown}')

      await expectActive(host, () => host.target(10))
    })

    it.skipIf(!host.typeahead)('typeahead reaches an unmounted item', async () => {
      const { user } = await render(<host.Fixture />)
      await host.start(user)
      await expectActive(host, () => host.target(0))
      expect(host.target(ZEBRA)).toBe(null)

      await user.keyboard('z')

      await expectActive(host, () => host.target(ZEBRA))
    })
  })

  describe('Combobox', () => {
    it('keeps aria-posinset and aria-setsize equal to the filtered collection, and resets the scroll', async () => {
      const { user } = await render(<ComboboxHost />)
      await HOSTS[1].start(user)
      await user.keyboard(HOSTS[1].toLast)
      await waitFor(() => {
        expect(queryItem(COUNT - 1)).toHaveAttribute('data-highlighted')
      })
      expect(virtualizer().scrollTop).toBeGreaterThan(0)

      await user.keyboard('77')

      const filtered = LABELS.filter((label) => label.toLowerCase().includes('77'))
      await waitFor(() => {
        expect(screen.getAllByRole('option')[0]).toHaveTextContent(filtered[0])
      })
      await waitFor(() => {
        expect(virtualizer().scrollTop).toBe(0)
      })
      for (const option of screen.getAllByRole('option')) {
        const position = filtered.indexOf(option.textContent!)
        expect(option).toHaveAttribute('aria-posinset', String(position + 1))
        expect(option).toHaveAttribute('aria-setsize', String(filtered.length))
      }
    })
  })

  describe.each([
    { name: 'Combobox', Fixture: ComboboxHost, open: (user: User) => user.click(byId('input')) },
    { name: 'Select', Fixture: SelectHost, open: (user: User) => user.click(byId('trigger')) },
  ])('$name hover', ({ Fixture, open }) => {
    it('highlights a partly visible item without scrolling', async () => {
      const { user } = await render(<Fixture virtualizerProps={{ style: { height: '250px' } }} />)
      await open(user)
      await waitFor(() => {
        expect(queryItem(7)).not.toBe(null)
      })
      await settle()
      const top = virtualizer().scrollTop

      await user.hover(item(7))

      await waitFor(() => {
        expect(item(7)).toHaveAttribute('data-highlighted')
      })
      await settle()
      expect(virtualizer().scrollTop).toBe(top)
    })
  })

  describe('Select', () => {
    it('keeps the selection when navigation replaces the visible options', async () => {
      const { user } = await render(<SelectHost virtualizerProps={selectWindow()} />)
      await HOSTS[2].start(user)
      await expectActive(HOSTS[2], () => queryItem(0))
      expect(byId('trigger')).toHaveTextContent(LABELS[0])
      await user.keyboard('{ArrowDown}')
      await expectActive(HOSTS[2], () => queryItem(1))
      await user.keyboard('{End}')
      await expectActive(HOSTS[2], () => queryItem(COUNT - 1))
      await settle()
      expect(queryItem(0)).toBeNull()
      expect(byId('trigger')).toHaveTextContent(LABELS[0])
    })

    it('clears a removed selection even when the visible rows did not change', async () => {
      const rootProps = { defaultValue: VALUES[COUNT - 1], items: SELECT_ITEMS }
      const { user, setProps } = await render(
        <SelectHost rootProps={rootProps} virtualizerProps={selectWindow()} />,
      )
      await user.click(byId('trigger'))
      await waitFor(() => expect(item(0)).toBeVisible())
      expect(queryItem(COUNT - 1)).toBeNull()
      expect(byId('trigger')).toHaveTextContent(LABELS[COUNT - 1])
      const items = SELECT_ITEMS.slice(0, -1)
      await setProps({ rootProps: { ...rootProps, items }, virtualizerProps: selectWindow(items) })
      await waitFor(() => expect(byId('trigger')).toHaveTextContent(/^$/))
    })

    it('turns alignItemWithTrigger off while a Virtualizer is registered', async () => {
      const { user } = await render(
        <div style={{ paddingTop: 100 }}>
          <SelectHost />
        </div>,
      )

      await user.click(byId('trigger'))

      await waitFor(() => {
        expect(byId('positioner')).toHaveAttribute('data-side')
      })
      expect(byId('positioner')).not.toHaveAttribute('data-side', 'none')
    })

    it('keeps alignItemWithTrigger without a Virtualizer', async () => {
      const { user } = await render(
        <div style={{ paddingTop: 100 }}>
          <SelectHost virtualized={false} />
        </div>,
      )

      await user.click(byId('trigger'))

      await waitFor(() => {
        expect(byId('positioner')).toHaveAttribute('data-side', 'none')
      })
    })

    it('skips items isItemDisabled reports, mounted or not', async () => {
      const { user } = await render(
        <SelectHost
          rootProps={{
            isItemDisabled: (_value: string, index: number) => index === 1 || index === COUNT - 1,
          }}
        />,
      )
      await HOSTS[2].start(user)
      await waitFor(() => {
        expect(item(0)).toHaveAttribute('data-highlighted')
      })

      await user.keyboard('{ArrowDown}')
      await waitFor(() => {
        expect(item(2)).toHaveAttribute('data-highlighted')
      })
      await user.keyboard('{End}')

      await waitFor(() => {
        expect(queryItem(COUNT - 2)).toHaveAttribute('data-highlighted')
      })
      expect(queryItem(COUNT - 1)).not.toHaveAttribute('data-highlighted')
    })
  })

  describe('Grid List', () => {
    it(
      'moves up and down by rows of 3 across unmounted rows in the grid layout',
      async () => {
        const { user } = await render(
          <GridListHost
            rootProps={{ layout: 'grid', columns: 3 }}
            virtualizerProps={{ layout: 'grid' }}
          />,
        )
        await user.tab()
        await waitFor(() => {
          expect(item(0)).toHaveFocus()
        })
        expect(item(1).parentElement).toBe(item(0).parentElement)
        expect(queryItem(120)).toBe(null)

        await user.keyboard('{ArrowDown}'.repeat(40))

        await waitFor(() => {
          expect(item(120)).toHaveFocus()
        })
        await user.keyboard('{ArrowUp}')
        await waitFor(() => {
          expect(item(117)).toHaveFocus()
        })
      },
      LOADED_TIMEOUT,
    )
  })

  describe('DataTable', () => {
    it('counts header, rows and footer in aria-rowcount and keeps the header row outside the windowed <tbody>', async () => {
      await render(<DataTableHost footer />)

      expect(byId('table')).toHaveAttribute('aria-rowcount', String(1 + COUNT + 1))
      expect(byId('row-head').closest('tbody')).toBe(null)
      expect(byId('row-head').closest('thead')).not.toBe(null)
      expect(byId('row-0')).toHaveAttribute('aria-rowindex', '2')
      expect(byId('row-0').closest('tbody')).not.toBe(null)
    })

    it('renders only the windowed columns, with aria-colindex', async () => {
      await render(<DataTableHost windowed />)
      expect(queryDataCell(0, 20)).toBe(null)

      await scrollLeft(byId('scroller'), 20 * COLUMN_WIDTH)

      await waitFor(() => {
        expect(queryDataCell(0, 20)).not.toBe(null)
      })
      expect(dataCell(0, 20)).toHaveAttribute('aria-colindex', '21')
      expect(queryDataCell(0, 0)).toBe(null)
    })

    it("keeps a focused cell's column rendered while it is scrolled out horizontally", async () => {
      await render(<DataTableHost windowed />)
      await focus(dataCell(0, 1))
      expect(dataCell(0, 1)).toHaveFocus()

      await scrollLeft(byId('scroller'), 20 * COLUMN_WIDTH)
      await waitFor(() => {
        expect(queryDataCell(0, 2)).toBe(null)
      })

      expect(dataCell(0, 1)).toHaveFocus()
      expect(dataCell(0, 1)).toHaveAttribute('aria-colindex', '2')
    })

    it(
      'Ctrl+End, the arrows, Home and End reach columns that are windowed out',
      async () => {
        const { user } = await render(<DataTableHost windowed />)
        await user.tab()
        await waitFor(() => {
          expect(dataCell(0, 0)).toHaveFocus()
        })
        expect(queryDataCell(COUNT - 1, TABLE_COLUMNS - 1)).toBe(null)

        await user.keyboard('{Control>}{End}{/Control}')

        await waitFor(() => {
          expect(queryDataCell(COUNT - 1, TABLE_COLUMNS - 1)).toHaveFocus()
        })
        expect(queryDataCell(COUNT - 1, 0)).toBe(null)

        await user.keyboard('{ArrowLeft}')
        await waitFor(() => {
          expect(queryDataCell(COUNT - 1, TABLE_COLUMNS - 2)).toHaveFocus()
        })

        await user.keyboard('{Home}')
        await waitFor(() => {
          expect(queryDataCell(COUNT - 1, 0)).toHaveFocus()
        })

        await user.keyboard('{End}')
        await waitFor(() => {
          expect(queryDataCell(COUNT - 1, TABLE_COLUMNS - 1)).toHaveFocus()
        })
      },
      LOADED_TIMEOUT,
    )
  })
})
