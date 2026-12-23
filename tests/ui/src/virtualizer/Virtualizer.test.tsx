import { describe, expect, it, onTestFinished, vi } from 'vitest'
import { Listbox } from '@base-ui/react/listbox'
import { createRenderer, isJSDOM, waitSingleFrame } from '#test-utils'
import { act, screen, waitFor } from '@mui/internal-test-utils'
import {
  ABOVE,
  COLUMN_WIDTH,
  COUNT,
  Chat,
  ChatInPage,
  Disabled,
  Feed,
  GROUPS,
  Grid,
  Grouped,
  Horizontal,
  InScrollArea,
  List,
  ROW_SIZE,
  TABLE_COLUMNS,
  Table,
  VALUES,
  VIEWPORT,
  Variable,
  Virtualizer,
  blurAll,
  byId,
  focus,
  indices,
  intersects,
  isBefore,
  isHiddenFromAT,
  messages,
  nudge,
  offsetIn,
  ported,
  queryById,
  queryRow,
  renderedRows,
  row,
  scrollLeft,
  scrollTop,
  settle,
  useFixtureStyles,
  useJsdomScrollerSizes,
  virtualizer,
} from './fixtures'

/**
 * The behavior tests of the Virtualizer. Upstream has not released one (mui/base-ui#5466 is open),
 * so this file is the spec, with `VirtualizerHosts.test.tsx`: `docs/design/log/virtualizer.md` (the
 * 52 rows, the API and the neutral suite plan), on top of `virtualizer-research.md`. It is written
 * once in the neutral form and runs on every adapter that has the port and on the React mirror; an
 * adapter without it skips the file (`ported`).
 *
 * jsdom has no layout: its tests read markup and pure behaviour, with the fixtures' scrollers given
 * their CSS sizes (`useJsdomScrollerSizes`). Windowing, scrolling, measurement and anchoring need a
 * browser and run in Chromium (`describe.skipIf(isJSDOM)`), and in the three browsers at a
 * milestone. A position "lands" within 1 px. A negative check runs after `settle()` (frames and a
 * pause longer than a scroll's settle timer), never inside `waitFor`.
 */

const near = (actual: number, expected: number) => Math.abs(actual - expected) <= 1

function retainProps(mode: 'focus' | 'active' | 'keep', index: number) {
  if (mode === 'active') {
    return { activeIndex: { index, scroll: false } }
  }
  return mode === 'keep' ? { keepMounted: [index] } : {}
}

const msg = (id: number) => byId(`msg-${id}`)
const atEnd = (element: HTMLElement) =>
  near(element.scrollTop + element.clientHeight, element.scrollHeight)

describe.skipIf(!ported)('<Virtualizer />', () => {
  const { render, renderToString } = createRenderer()
  useFixtureStyles()
  useJsdomScrollerSizes()

  describe('markup', () => {
    it('wraps the spacer, the window and every row in role="presentation" elements', async () => {
      await render(<List />)

      const rows = screen.getAllByRole('listitem')
      expect(rows.length).toBeGreaterThan(0)
      for (const element of rows) {
        expect(element.parentElement).toHaveAttribute('role', 'presentation')
      }
      for (const child of Array.from(virtualizer().children)) {
        expect(child).toHaveAttribute('role', 'presentation')
      }
    })

    it('writes no role, tabindex or aria-busy on the Virtualizer element', async () => {
      await render(<List />)

      expect(virtualizer()).not.toHaveAttribute('role')
      expect(virtualizer()).not.toHaveAttribute('tabindex')
      expect(virtualizer()).not.toHaveAttribute('aria-busy')
    })

    it('takes a role, tabindex and label through its props for a list of plain content', async () => {
      await render(<List virtualizerProps={{ role: 'region', tabIndex: 0, 'aria-label': 'Log' }} />)

      expect(virtualizer()).toHaveAttribute('role', 'region')
      expect(virtualizer()).toHaveAttribute('tabindex', '0')
      expect(virtualizer()).toHaveAttribute('aria-label', 'Log')
    })

    it.each([
      { name: 'vertical by default', props: {}, expected: 'vertical' },
      { name: 'horizontal', props: { orientation: 'horizontal' }, expected: 'horizontal' },
    ])('writes data-orientation, $name', async ({ props, expected }) => {
      await render(<List virtualizerProps={props} />)

      expect(virtualizer()).toHaveAttribute('data-orientation', expected)
    })

    it('writes data-empty for an empty collection only', async () => {
      const { setProps } = await render(<List count={0} />)

      expect(virtualizer()).toHaveAttribute('data-empty')
      expect(screen.queryAllByRole('listitem')).toHaveLength(0)

      await setProps({ count: 3 })

      expect(virtualizer()).not.toHaveAttribute('data-empty')
    })

    it.each([
      { name: 'the default estimate of 32 px', props: {}, expected: `${COUNT * 32}px` },
      {
        name: 'estimatedItemHeight',
        props: { estimatedItemHeight: 40 },
        sizes: Object.fromEntries(indices(COUNT).map((index) => [index, 40])),
        expected: `${COUNT * 40}px`,
      },
      {
        name: 'an estimate by index',
        // The rows rendered first are 32 px, so a browser's first measurement leaves the sum as is.
        props: { estimatedItemHeight: (index: number) => (index < 500 ? ROW_SIZE : 40) },
        expected: `${500 * ROW_SIZE + 500 * 40}px`,
      },
      { name: 'a fixed itemHeight', props: { itemHeight: 25 }, expected: `${COUNT * 25}px` },
    ])('sets --total-size from $name before measurement', async ({ props, sizes, expected }) => {
      await render(<List virtualizerProps={props} sizes={sizes} />)

      expect(virtualizer().style.getPropertyValue('--total-size')).toBe(expected)
    })

    it('gives every row wrapper display: flow-root, so its margins are measured', async () => {
      await render(<List />)

      expect(getComputedStyle(row(0).parentElement!).display).toBe('flow-root')
    })

    it('puts data-index on the row wrapper and in the row props', async () => {
      await render(<List />)

      expect(row(3)).toHaveAttribute('data-index', '3')
      expect(row(3).parentElement).toHaveAttribute('data-index', '3')
    })
  })

  describe('rows before measurement and on the server', () => {
    it('renders 15 rows from 0 on the server, with --total-size from estimates', async () => {
      const { container } = await renderToString(<List before={false} />)

      expect(renderedRows(container)).toEqual(indices(15))
      const element = container.querySelector('[data-testid="virtualizer"]') as HTMLElement
      expect(element).toHaveAttribute('data-orientation', 'vertical')
      expect(element.style.getPropertyValue('--total-size')).toBe(`${COUNT * 32}px`)
      expect(container.querySelector('[data-testid="row-0"]')).toHaveAttribute('aria-posinset', '1')
      expect(container.querySelector('[data-testid="row-0"]')).toHaveAttribute(
        'aria-setsize',
        String(COUNT),
      )
    })

    it.each([
      { name: 'initialItemCount', props: { initialItemCount: 5 }, expected: indices(5) },
      {
        name: 'initialIndex',
        props: { initialIndex: 500 },
        expected: indices(15).map((offset) => 500 + offset),
      },
      {
        name: 'anchor="end"',
        props: { anchor: 'end' },
        expected: indices(15).map((offset) => COUNT - 15 + offset),
      },
    ])('renders the server rows given by $name', async ({ props, expected }) => {
      const { container } = await renderToString(<List before={false} virtualizerProps={props} />)

      expect(renderedRows(container)).toEqual(expected)
    })

    it('hydrates the server rows without a mismatch', async () => {
      const { container, hydrate } = await renderToString(<List before={false} />)

      await expect(async () => {
        await hydrate()
        await settle()
      }).not.toErrorDev()
      expect(container.querySelector('[data-testid="row-0"]')).toHaveAttribute('aria-posinset', '1')
    })
  })

  describe('prop: itemAria', () => {
    it("writes aria-posinset and aria-setsize from the collection with 'set', the default of a list", async () => {
      await render(<List />)

      expect(row(0)).toHaveAttribute('aria-posinset', '1')
      expect(row(4)).toHaveAttribute('aria-posinset', '5')
      expect(row(4)).toHaveAttribute('aria-setsize', String(COUNT))
      expect(row(4)).not.toHaveAttribute('aria-rowindex')
    })

    it.each([
      { name: 'a larger total', totalItems: 5000, expected: '5000' },
      { name: 'an unknown total', totalItems: -1, expected: '-1' },
    ])('takes aria-setsize from totalItems, $name', async ({ totalItems, expected }) => {
      await render(<List virtualizerProps={{ totalItems }} />)

      expect(row(2)).toHaveAttribute('aria-setsize', expected)
      expect(row(2)).toHaveAttribute('aria-posinset', '3')
    })

    it("writes aria-rowindex only with 'row'", async () => {
      await render(<List virtualizerProps={{ itemAria: 'row' }} />)

      expect(row(4)).toHaveAttribute('aria-rowindex', '5')
      expect(row(4)).not.toHaveAttribute('aria-posinset')
      expect(row(4)).not.toHaveAttribute('aria-setsize')
    })

    it("writes no ARIA with 'none'", async () => {
      await render(<List virtualizerProps={{ itemAria: 'none' }} />)

      expect(row(4)).not.toHaveAttribute('aria-posinset')
      expect(row(4)).not.toHaveAttribute('aria-setsize')
      expect(row(4)).not.toHaveAttribute('aria-rowindex')
    })

    it('writes aria-rowindex by default in the grid layout', async () => {
      await render(<Grid />)

      const firstRowCell = byId('cell-0')
      expect(firstRowCell.closest('[aria-rowindex]')).not.toBe(null)
      expect(firstRowCell).not.toHaveAttribute('aria-posinset')
    })

    it.each([
      { name: 'by default', props: {}, rowindex: '1' },
      { name: "with 'row'", props: { itemAria: 'row' }, rowindex: '1' },
      { name: "with 'none'", props: { itemAria: 'none' }, rowindex: null },
    ])(
      'never puts aria-posinset on a <tr> in the table layout, $name',
      async ({ props, rowindex }) => {
        await render(<Table virtualizerProps={props} />)

        expect(row(0).tagName).toBe('TR')
        expect(row(0)).not.toHaveAttribute('aria-posinset')
        expect(row(0)).not.toHaveAttribute('aria-setsize')
        if (rowindex === null) {
          expect(row(0)).not.toHaveAttribute('aria-rowindex')
        } else {
          expect(row(0)).toHaveAttribute('aria-rowindex', rowindex)
        }
      },
    )
  })

  describe('prop: enabled', () => {
    it('renders every row in flow with no spacer or window when false', async () => {
      await render(<Disabled count={100} />)

      expect(renderedRows()).toEqual(indices(100))
      const wrappers = Array.from(virtualizer().querySelectorAll('[role="presentation"]'))
      for (const wrapper of wrappers) {
        expect(wrapper.querySelectorAll('[role="listitem"]')).toHaveLength(1)
      }
    })

    it('windows the same list when true', async () => {
      await render(<List count={100} />)

      expect(renderedRows().length).toBeLessThan(100)
    })
  })

  describe('groups', () => {
    it('wraps each group in role="group" labelled by its rendered, aria-hidden header', async () => {
      await render(<Grouped />)

      const groups = screen.getAllByRole('group')
      expect(groups.length).toBeGreaterThan(0)
      for (const group of groups) {
        const labelledBy = group.getAttribute('aria-labelledby')!
        expect(labelledBy).toBeTruthy()
        const header = document.getElementById(labelledBy)
        expect(header).not.toBe(null)
        expect(header).toHaveAttribute('aria-hidden', 'true')
      }
      expect(screen.getByRole('group', { name: 'Group 0' })).toContainElement(row(0))
    })

    it('keeps the first group header as the first child of its group wrapper, not hidden', async () => {
      await render(<Grouped />)

      const header = byId('header-0')
      expect(header.parentElement).toHaveAttribute('role', 'group')
      expect(header.parentElement!.firstElementChild).toBe(header)
      expect(header).not.toHaveAttribute('hidden')
    })

    it('passes the group and its index to renderGroupHeader', async () => {
      const renderGroupHeader = vi.fn((group: any, groupIndex: number, headerProps: any) => (
        <div {...headerProps} data-testid={`header-${groupIndex}`}>
          {group.label}
        </div>
      ))
      await render(<Grouped virtualizerProps={{ renderGroupHeader }} />)

      expect(renderGroupHeader).toHaveBeenCalledWith(GROUPS[0], 0, expect.anything())
      expect(byId('header-0')).toHaveTextContent('Group 0')
    })
  })

  describe('development warnings', () => {
    it('does not warn for a bounded list with keys', async () => {
      await expect(async () => {
        await render(<List />)
        await settle()
      }).not.toWarnDev()
    })

    it('errors once for object items without getItemKey', async () => {
      const objects = indices(20).map((index) => ({ id: index }))
      await expect(async () => {
        const { setProps } = await render(
          <Virtualizer data-testid="virtualizer" items={objects} style={{ height: '256px' }}>
            {(entry: { id: number }, index: number, rowProps: Record<string, any>) => (
              <div {...rowProps} data-testid={`row-${index}`}>
                {`Row ${entry.id}`}
              </div>
            )}
          </Virtualizer>,
        )
        await settle()
        await setProps({ items: objects.slice(1) })
        await settle()
      }).toErrorDev('getItemKey')
    })

    it('does not error for object items with getItemKey', async () => {
      const objects = indices(20).map((index) => ({ id: index }))
      await expect(async () => {
        await render(
          <Virtualizer
            data-testid="virtualizer"
            items={objects}
            getItemKey={(entry: { id: number }) => entry.id}
            style={{ height: '256px' }}
          >
            {(entry: { id: number }, index: number, rowProps: Record<string, any>) => (
              <div {...rowProps} data-testid={`row-${index}`}>
                {`Row ${entry.id}`}
              </div>
            )}
          </Virtualizer>,
        )
        await settle()
      }).not.toErrorDev()
    })

    it('warns once for items passed inside a host', async () => {
      await expect(async () => {
        const { setProps } = await render(
          <Listbox.Root aria-label="Items" items={VALUES}>
            <Virtualizer data-testid="virtualizer" items={VALUES} style={{ height: '256px' }}>
              {(value: string) => <Listbox.Item value={value}>{value}</Listbox.Item>}
            </Virtualizer>
          </Listbox.Root>,
        )
        await settle()
        await setProps({})
        await settle()
      }).toWarnDev('items')
    })

    it('warns once for static Items next to the Virtualizer in a host', async () => {
      await expect(async () => {
        await render(
          <Listbox.Root aria-label="Items" items={VALUES}>
            <Listbox.Item value="static">Static</Listbox.Item>
            <Virtualizer data-testid="virtualizer" style={{ height: '256px' }}>
              {(value: string) => <Listbox.Item value={value}>{value}</Listbox.Item>}
            </Virtualizer>
          </Listbox.Root>,
        )
        await settle()
      }).toWarnDev('static')
    })

    it('warns once for two Virtualizers in one host', async () => {
      await expect(async () => {
        await render(
          <Listbox.Root aria-label="Items" items={VALUES}>
            <Virtualizer data-testid="virtualizer" style={{ height: '256px' }}>
              {(value: string) => <Listbox.Item value={value}>{value}</Listbox.Item>}
            </Virtualizer>
            <Virtualizer data-testid="virtualizer" style={{ height: '256px' }}>
              {(value: string) => <Listbox.Item value={value}>{value}</Listbox.Item>}
            </Virtualizer>
          </Listbox.Root>,
        )
        await settle()
      }).toWarnDev('more than one')
    })

    it('warns once for a table row whose renderer did not spread its props', async () => {
      await expect(async () => {
        await render(<Table spread={false} />)
        await settle()
      }).toWarnDev('third argument')
    })

    it('warns once for an unbounded scroller', async () => {
      await expect(async () => {
        await render(
          <Virtualizer data-testid="unbounded" items={indices(20)}>
            {(entry: number, index: number, rowProps: Record<string, any>) => (
              <div {...rowProps} className="vt-row" data-testid={`row-${index}`}>
                {`Row ${entry}`}
              </div>
            )}
          </Virtualizer>,
        )
        await settle()
        await settle()
      }).toWarnDev('constrained height')
    })

    it.each([
      { name: 'a width prop on a vertical list', props: { itemWidth: 80 }, message: 'itemWidth' },
      {
        name: 'a height prop on a horizontal list',
        props: { orientation: 'horizontal', itemHeight: 32 },
        message: 'itemHeight',
      },
    ])('warns once for $name', async ({ props, message }) => {
      await expect(async () => {
        const { setProps } = await render(<List virtualizerProps={props} />)
        await settle()
        await setProps({ count: COUNT - 1 })
        await settle()
      }).toWarnDev(message)
    })
  })

  describe.skipIf(isJSDOM)('windowing', () => {
    it('renders the viewport plus the overscan, in increasing DOM order', async () => {
      await render(<List />)

      await scrollTop(virtualizer(), 500 * ROW_SIZE)

      await waitFor(() => {
        expect(near(offsetIn(row(500), virtualizer()), 0)).toBe(true)
      })
      const rendered = renderedRows()
      expect(rendered.length).toBeGreaterThanOrEqual(15)
      expect(Math.min(...rendered)).toBeLessThanOrEqual(498)
      expect(Math.max(...rendered)).toBeGreaterThanOrEqual(509)
      expect(rendered).not.toContain(0)
      expect(rendered).toEqual(rendered.toSorted((a, b) => a - b))
    })

    it('keeps the element of a key across a small scroll', async () => {
      await render(<List />)
      await scrollTop(virtualizer(), 500 * ROW_SIZE)
      const element = row(503)

      await scrollTop(virtualizer(), 501 * ROW_SIZE)

      expect(row(503)).toBe(element)
    })

    it('splits the overscan at rest so rows are mounted on both sides of the viewport', async () => {
      await render(<List />)

      await scrollTop(virtualizer(), 500 * ROW_SIZE)

      expect(queryRow(499)).not.toBe(null)
      expect(queryRow(508)).not.toBe(null)
    })
  })

  describe.skipIf(isJSDOM)('the active and the focused row', () => {
    const RETAINED = [
      { name: 'the focused row', mode: 'focus' },
      { name: 'the activeIndex row with no DOM focus', mode: 'active' },
      { name: 'a keepMounted row', mode: 'keep' },
    ] as const

    it.each(RETAINED)(
      'keeps $name mounted, exposed and before the window when the range starts after it',
      async ({ mode }) => {
        await render(<List virtualizerProps={retainProps(mode, 5)} />)
        if (mode === 'focus') {
          await focus(row(5))
        }
        expect(queryRow(6)).not.toBe(null)

        await scrollTop(virtualizer(), 200 * ROW_SIZE)

        await waitFor(() => {
          expect(queryRow(6)).toBe(null)
        })
        expect(row(5).isConnected).toBe(true)
        expect(isBefore(row(5), row(200))).toBe(true)
        expect(isHiddenFromAT(row(5))).toBe(false)
        expect(intersects(row(5), virtualizer())).toBe(false)
        expect(getComputedStyle(row(5)).pointerEvents).toBe('none')
        if (mode === 'focus') {
          expect(row(5)).toHaveFocus()
        }
      },
    )

    it.each(RETAINED)(
      "keeps $name mounted after the window when the range's exclusive end equals its index",
      async ({ mode }) => {
        const TARGET = 40
        const onRangeChange = vi.fn()
        await render(<List virtualizerProps={{ onRangeChange, ...retainProps(mode, TARGET) }} />)
        await scrollTop(virtualizer(), 1000)
        if (mode === 'focus') {
          await focus(row(TARGET))
        } else {
          await blurAll()
        }
        const lastRange = () =>
          onRangeChange.mock.calls.at(-1)?.[0] as { start: number; end: number }
        await waitFor(() => {
          expect(lastRange().end).toBeGreaterThan(TARGET)
        })

        let top = 1000
        while (lastRange().end > TARGET && top > 0) {
          const calls = onRangeChange.mock.calls.length
          top -= ROW_SIZE
          await scrollTop(virtualizer(), top)
          await waitFor(() => {
            expect(onRangeChange.mock.calls.length).toBeGreaterThan(calls)
          })
        }

        expect(lastRange().end).toBe(TARGET)
        expect(row(TARGET).isConnected).toBe(true)
        expect(isBefore(row(TARGET - 1), row(TARGET))).toBe(true)
        expect(isHiddenFromAT(row(TARGET))).toBe(false)
        if (mode === 'focus') {
          expect(row(TARGET)).toHaveFocus()
        }
      },
    )

    it('lets the retained focused row unmount once focus leaves it', async () => {
      await render(<List />)
      await focus(row(5))
      await scrollTop(virtualizer(), 200 * ROW_SIZE)
      expect(row(5)).toHaveFocus()

      await focus(row(200))
      await settle()

      expect(queryRow(5)).toBe(null)
    })

    it('scrolls to a numeric activeIndex', async () => {
      const { setProps } = await render(<List />)
      expect(queryRow(300)).toBe(null)

      await setProps({ virtualizerProps: { activeIndex: 300 } })

      await waitFor(() => {
        expect(intersects(row(300), virtualizer())).toBe(true)
      })
    })

    it('does not scroll to an activeIndex with scroll: false', async () => {
      const { setProps } = await render(<List />)

      await setProps({ virtualizerProps: { activeIndex: { index: 300, scroll: false } } })
      await settle()

      expect(virtualizer().scrollTop).toBe(0)
      expect(row(300).isConnected).toBe(true)
    })
  })

  describe.skipIf(isJSDOM)('Tab from a scrolled-out focused row', () => {
    it('Tab goes to the control after the list', async () => {
      const { user } = await render(<List />)
      await focus(row(5))
      await scrollTop(virtualizer(), 200 * ROW_SIZE)
      expect(row(5)).toHaveFocus()

      await user.tab()

      expect(byId('after')).toHaveFocus()
    })

    it('Shift+Tab goes to the control before the list', async () => {
      const { user } = await render(<List />)
      await focus(row(5))
      await scrollTop(virtualizer(), 200 * ROW_SIZE)
      expect(row(5)).toHaveFocus()

      await user.tab({ shift: true })

      expect(byId('before')).toHaveFocus()
    })
  })

  describe.skipIf(isJSDOM)('actionsRef.scrollToIndex', () => {
    it.each([
      { align: 'start', expected: () => 0 },
      { align: 'center', expected: (size: number) => (VIEWPORT - size) / 2 },
      { align: 'end', expected: (size: number) => VIEWPORT - size },
    ] as const)(
      "lands the row within 1 px with align: '$align' over estimated sizes",
      async ({ align, expected }) => {
        const actionsRef: { current: any } = { current: null }
        await render(<Variable virtualizerProps={{ actionsRef }} />)
        expect(queryRow(900)).toBe(null)

        await act(async () => {
          actionsRef.current.scrollToIndex(900, { align })
        })

        await waitFor(() => {
          expect(
            near(
              offsetIn(row(900), virtualizer()),
              expected(row(900).getBoundingClientRect().height),
            ),
          ).toBe(true)
        })
      },
    )

    it("does not move for a visible row with align: 'auto'", async () => {
      const actionsRef: { current: any } = { current: null }
      await render(<Variable virtualizerProps={{ actionsRef }} />)
      await settle()
      await scrollTop(virtualizer(), 100)
      expect(virtualizer().scrollTop).toBe(100)
      expect(offsetIn(row(3), virtualizer())).toBeGreaterThanOrEqual(0)
      expect(row(3).getBoundingClientRect().bottom).toBeLessThanOrEqual(
        virtualizer().getBoundingClientRect().bottom,
      )

      await act(async () => {
        actionsRef.current.scrollToIndex(3, { align: 'auto' })
      })
      await settle()

      expect(virtualizer().scrollTop).toBe(100)
    })

    it('respects CSS scroll-padding-top', async () => {
      const actionsRef: { current: any } = { current: null }
      await render(
        <Variable
          virtualizerProps={{
            actionsRef,
            style: { height: `${VIEWPORT}px`, scrollPaddingTop: '40px' },
          }}
        />,
      )

      await act(async () => {
        actionsRef.current.scrollToIndex(900, { align: 'start' })
      })

      await waitFor(() => {
        expect(near(offsetIn(row(900), virtualizer()), 40)).toBe(true)
      })
    })

    it('lets paddingStart override scroll-padding', async () => {
      const actionsRef: { current: any } = { current: null }
      await render(
        <Variable
          virtualizerProps={{
            actionsRef,
            style: { height: `${VIEWPORT}px`, scrollPaddingTop: '40px' },
          }}
        />,
      )

      await act(async () => {
        actionsRef.current.scrollToIndex(900, { align: 'start', paddingStart: 10 })
      })

      await waitFor(() => {
        expect(near(offsetIn(row(900), virtualizer()), 10)).toBe(true)
      })
    })

    it('reports the metrics of a measured row and the index at an offset', async () => {
      const actionsRef: { current: any } = { current: null }
      await render(<List virtualizerProps={{ actionsRef }} />)
      await settle()

      expect(actionsRef.current.getItemMetrics(3)).toEqual({ offset: 3 * ROW_SIZE, size: ROW_SIZE })
      expect(actionsRef.current.getIndexAtOffset(3 * ROW_SIZE + 5)).toBe(3)
    })
  })

  describe.skipIf(isJSDOM)('measurement', () => {
    it("keeps the first visible row's position when a row above it grows", async () => {
      const { setProps } = await render(<List />)
      await scrollTop(virtualizer(), 100 * ROW_SIZE)
      expect(queryRow(98)).not.toBe(null)
      const before = row(100).getBoundingClientRect().top

      await setProps({ sizes: { 98: ROW_SIZE + 100 } })

      await waitFor(() => {
        expect(near(row(100).getBoundingClientRect().top, before)).toBe(true)
      })
    })

    it('does not measure rows while the list is display: none', async () => {
      await render(
        <div data-testid="box" style={{ display: 'none' }}>
          <List />
        </div>,
      )
      await settle()

      expect(virtualizer().style.getPropertyValue('--total-size')).toBe(`${COUNT * ROW_SIZE}px`)

      await act(async () => {
        byId('box').style.display = ''
      })
      await settle()

      expect(queryRow(0)).not.toBe(null)
      expect(queryRow(COUNT - 1)).toBe(null)
    })

    it('sets overflow-anchor: none on the window', async () => {
      await render(<List />)

      expect(getComputedStyle(row(0).parentElement!.parentElement!).overflowAnchor).toBe('none')
    })

    it('keeps the first visible row in place on remeasure()', async () => {
      const actionsRef: { current: any } = { current: null }
      await render(<Variable virtualizerProps={{ actionsRef }} />)
      await act(async () => {
        actionsRef.current.scrollToIndex(300, { align: 'start' })
      })
      await waitFor(() => {
        expect(near(offsetIn(row(300), virtualizer()), 0)).toBe(true)
      })

      await act(async () => {
        actionsRef.current.remeasure()
      })
      await settle()

      expect(near(offsetIn(row(300), virtualizer()), 0)).toBe(true)
    })
  })

  describe.skipIf(isJSDOM)('prop: anchor="end"', () => {
    it('starts at the end', async () => {
      await render(<Chat messages={messages(1000, 200)} />)

      await waitFor(() => {
        expect(atEnd(virtualizer())).toBe(true)
      })
      expect(intersects(msg(1199), virtualizer())).toBe(true)
    })

    it('starts at the very end when the rows measure larger than the estimate', async () => {
      await render(
        <Chat messages={messages(1000, 200)} virtualizerProps={{ estimatedItemHeight: 20 }} />,
      )
      await settle()

      expect(virtualizer().scrollHeight).toBe(200 * ROW_SIZE)
      expect(atEnd(virtualizer())).toBe(true)
      expect(intersects(msg(1199), virtualizer())).toBe(true)
    })

    it('follows an append while at the end', async () => {
      const { setProps } = await render(<Chat messages={messages(1000, 200)} />)
      await waitFor(() => {
        expect(atEnd(virtualizer())).toBe(true)
      })

      await setProps({ messages: messages(1000, 201) })

      await waitFor(() => {
        expect(intersects(msg(1200), virtualizer())).toBe(true)
      })
      expect(atEnd(virtualizer())).toBe(true)
    })

    it('does not follow an append after the user scrolled up', async () => {
      const { setProps } = await render(<Chat messages={messages(1000, 200)} />)
      await waitFor(() => {
        expect(atEnd(virtualizer())).toBe(true)
      })
      await scrollTop(virtualizer(), 100 * ROW_SIZE)

      await setProps({ messages: messages(1000, 201) })
      await settle()

      expect(virtualizer().scrollTop).toBe(100 * ROW_SIZE)
      expect(intersects(msg(1100), virtualizer())).toBe(true)
    })

    it('keeps the first visible row in place on a prepend of 20', async () => {
      const { setProps } = await render(<Chat messages={messages(1000, 200)} />)
      await waitFor(() => {
        expect(atEnd(virtualizer())).toBe(true)
      })
      await scrollTop(virtualizer(), 100 * ROW_SIZE)
      const before = offsetIn(msg(1100), virtualizer())

      await setProps({ messages: messages(980, 220) })

      await waitFor(() => {
        expect(near(offsetIn(msg(1100), virtualizer()), before)).toBe(true)
      })
    })

    describe('when its scroller shrinks, with content after the list', () => {
      const END = ABOVE + 200 * ROW_SIZE - VIEWPORT

      it.each([
        { reader: 'at the end', top: END, expected: END + 100 },
        { reader: 'past the end', top: END + 200, expected: END + 200 },
      ])('a reader $reader', async ({ top, expected }) => {
        await render(<ChatInPage />)
        await settle()
        const scroller = byId('scroller')
        await scrollTop(scroller, top)
        expect(near(scroller.scrollTop, top)).toBe(true)

        await act(async () => {
          scroller.style.height = `${VIEWPORT - 100}px`
        })
        await settle()

        expect(near(scroller.scrollTop, expected)).toBe(true)
      })
    })

    it('calls onStartReached once per arrival at the start', async () => {
      const onStartReached = vi.fn()
      await render(<Chat messages={messages(1000, 200)} virtualizerProps={{ onStartReached }} />)
      await waitFor(() => {
        expect(atEnd(virtualizer())).toBe(true)
      })
      expect(onStartReached).not.toHaveBeenCalled()

      await scrollTop(virtualizer(), 0)
      await waitFor(() => {
        expect(onStartReached).toHaveBeenCalledTimes(1)
      })
      await nudge(virtualizer())

      expect(onStartReached).toHaveBeenCalledTimes(1)
    })
  })

  describe.skipIf(isJSDOM)('prop: onEndReached', () => {
    it('fires once per arrival and again after the collection grows', async () => {
      const onEndReached = vi.fn()
      const { setProps } = await render(
        <List virtualizerProps={{ onEndReached, endReachedThreshold: 100 }} />,
      )
      expect(onEndReached).not.toHaveBeenCalled()

      await scrollTop(virtualizer(), virtualizer().scrollHeight)
      await waitFor(() => {
        expect(onEndReached).toHaveBeenCalledTimes(1)
      })
      await nudge(virtualizer())
      expect(onEndReached).toHaveBeenCalledTimes(1)

      await setProps({ count: COUNT + 1 })
      await settle()
      await scrollTop(virtualizer(), virtualizer().scrollHeight)

      await waitFor(() => {
        expect(onEndReached).toHaveBeenCalledTimes(2)
      })
    })

    it('fires within endReachedThreshold of the end', async () => {
      const onEndReached = vi.fn()
      await render(<List virtualizerProps={{ onEndReached, endReachedThreshold: 200 }} />)

      const element = virtualizer()
      await scrollTop(element, element.scrollHeight - element.clientHeight - 300)
      expect(onEndReached).not.toHaveBeenCalled()
      await scrollTop(element, element.scrollHeight - element.clientHeight - 100)

      await waitFor(() => {
        expect(onEndReached).toHaveBeenCalledTimes(1)
      })
    })
  })

  describe.skipIf(isJSDOM)('prop: onRangeChange', () => {
    it('fires once after a scroll settles, with the new range', async () => {
      const onRangeChange = vi.fn()
      await render(<List virtualizerProps={{ onRangeChange }} />)
      await settle()
      const calls = onRangeChange.mock.calls.length

      await scrollTop(virtualizer(), 500 * ROW_SIZE)

      expect(onRangeChange).toHaveBeenCalledTimes(calls + 1)
      const range = onRangeChange.mock.calls.at(-1)![0]
      expect(range.start).toBeLessThanOrEqual(500)
      expect(range.end).toBeGreaterThanOrEqual(508)
      expect(range.end).toBeGreaterThan(range.start)
    })

    it('does not fire for a scroll inside the same range', async () => {
      const onRangeChange = vi.fn()
      await render(<List virtualizerProps={{ onRangeChange }} />)
      await scrollTop(virtualizer(), 500 * ROW_SIZE)
      const calls = onRangeChange.mock.calls.length

      await scrollTop(virtualizer(), 500 * ROW_SIZE + 1)

      expect(onRangeChange).toHaveBeenCalledTimes(calls)
    })
  })

  describe.skipIf(isJSDOM)('prop: orientation="horizontal"', () => {
    it.each([
      { dir: 'ltr', edge: 'left' },
      { dir: 'rtl', edge: 'right' },
    ] as const)('lands scrollToIndex at the start edge in $dir', async ({ dir, edge }) => {
      const actionsRef: { current: any } = { current: null }
      await render(<Horizontal dir={dir} virtualizerProps={{ actionsRef }} />)
      expect(queryRow(500)).toBe(null)

      await act(async () => {
        actionsRef.current.scrollToIndex(500, { align: 'start' })
      })

      await waitFor(() => {
        expect(near(offsetIn(row(500), virtualizer(), edge), 0)).toBe(true)
      })
    })

    it.each([
      { dir: 'ltr', edge: 'left', sign: 1 },
      { dir: 'rtl', edge: 'right', sign: -1 },
    ] as const)('renders the range scrollLeft shows in $dir', async ({ dir, edge, sign }) => {
      await render(<Horizontal dir={dir} />)

      await scrollLeft(virtualizer(), sign * 300 * 80)

      await waitFor(() => {
        expect(near(offsetIn(row(300), virtualizer(), edge), 0)).toBe(true)
      })
      expect(queryRow(0)).toBe(null)
    })
  })

  describe.skipIf(isJSDOM)('prop: layout="grid"', () => {
    it('renders rows of 3 cells, each in one role="presentation" row wrapper', async () => {
      await render(<Grid />)

      const wrapper = byId('cell-0').parentElement!
      expect(wrapper).toHaveAttribute('role', 'presentation')
      expect(byId('cell-1').parentElement).toBe(wrapper)
      expect(byId('cell-2').parentElement).toBe(wrapper)
      expect(byId('cell-3').parentElement).not.toBe(wrapper)
      expect(near(offsetIn(byId('cell-3'), virtualizer()), ROW_SIZE)).toBe(true)
    })

    it('windows by row', async () => {
      await render(<Grid />)

      await scrollTop(virtualizer(), 300 * ROW_SIZE)

      await waitFor(() => {
        expect(near(offsetIn(byId('cell-900'), virtualizer()), 0)).toBe(true)
      })
      expect(byId('cell-901').parentElement).toBe(byId('cell-900').parentElement)
      expect(queryById('cell-0')).toBe(null)
    })
  })

  describe.skipIf(isJSDOM)('prop: layout="table"', () => {
    it('keeps the <thead> outside the windowed <tbody>', async () => {
      await render(<Table />)
      await scrollTop(byId('scroller'), 200 * ROW_SIZE)

      await waitFor(() => {
        expect(queryRow(0)).toBe(null)
      })
      expect(byId('head-row').closest('tbody')).toBe(null)
      expect(row(205).closest('tbody')).not.toBe(null)
      expect(row(205).parentElement!.tagName).toBe('TBODY')
    })

    it('renders only the cells from columnStart to columnEnd, with aria-colindex', async () => {
      await render(<Table columns />)
      expect(queryById('cell-0-20')).toBe(null)

      await scrollLeft(byId('scroller'), 20 * COLUMN_WIDTH)

      await waitFor(() => {
        expect(queryById('cell-0-20')).not.toBe(null)
      })
      expect(byId('cell-0-20')).toHaveAttribute('aria-colindex', '21')
      expect(queryById('cell-0-0')).toBe(null)
      expect(row(0).querySelectorAll('td').length).toBeLessThan(TABLE_COLUMNS)
    })

    it('places the first rendered column by --column-offset', async () => {
      await render(<Table columns />)

      await scrollLeft(byId('scroller'), 20 * COLUMN_WIDTH)

      await waitFor(() => {
        expect(near(offsetIn(byId('cell-0-20'), byId('scroller'), 'left'), 0)).toBe(true)
      })
      const first = Number(row(0).querySelector('td')!.getAttribute('aria-colindex')) - 1
      expect(row(0).style.getPropertyValue('--column-offset')).toBe(`${first * COLUMN_WIDTH}px`)
    })
  })

  describe.skipIf(isJSDOM)('groups and the sticky header', () => {
    it("keeps the first visible group's header at the top with the sticky CSS", async () => {
      await render(<Grouped />)

      await scrollTop(virtualizer(), (3 * 50 + 20) * ROW_SIZE)

      await waitFor(() => {
        expect(near(offsetIn(byId('header-3'), virtualizer()), 0)).toBe(true)
      })
      expect(byId('header-3')).not.toHaveAttribute('hidden')
      expect(byId('header-3').parentElement).toHaveAttribute('role', 'group')
    })

    it('keeps every rendered row labelled by a header that is in the DOM', async () => {
      await render(<Grouped />)

      await scrollTop(virtualizer(), (3 * 50 + 49) * ROW_SIZE)

      await waitFor(() => {
        expect(queryRow(200)).not.toBe(null)
      })
      for (const group of screen.getAllByRole('group')) {
        expect(document.getElementById(group.getAttribute('aria-labelledby')!)).not.toBe(null)
      }
    })
  })

  describe.skipIf(isJSDOM)('outside scrollers', () => {
    it.each([
      {
        name: 'the window',
        Fixture: Feed,
        scroller: () => document.scrollingElement as HTMLElement,
        top: () => 0,
      },
      {
        name: 'a ScrollArea viewport (scrollElement={null})',
        Fixture: InScrollArea,
        scroller: () => byId('viewport'),
        top: () => byId('viewport').getBoundingClientRect().top,
      },
    ])('follows $name with content above the list', async ({ Fixture, scroller, top }) => {
      onTestFinished(() => {
        window.scrollTo(0, 0)
      })
      await render(<Fixture />)
      expect(queryRow(100)).toBe(null)

      await scrollTop(scroller(), ABOVE + 100 * ROW_SIZE)

      await waitFor(() => {
        expect(near(row(100).getBoundingClientRect().top, top())).toBe(true)
      })
      expect(queryRow(0)).toBe(null)
    })

    it('keeps the range across a modal Dialog opening and closing', async () => {
      onTestFinished(() => {
        window.scrollTo(0, 0)
      })
      await render(<Feed dialog />)
      await scrollTop(document.scrollingElement as HTMLElement, ABOVE + 100 * ROW_SIZE)
      await waitFor(() => {
        expect(near(row(100).getBoundingClientRect().top, 0)).toBe(true)
      })

      await act(async () => {
        byId('open').click()
      })
      await waitFor(() => {
        expect(queryById('dialog')).not.toBe(null)
      })
      await settle()
      await act(async () => {
        byId('close').click()
      })
      await waitFor(() => {
        expect(queryById('dialog')).toBe(null)
      })
      await settle()

      expect(near(row(100).getBoundingClientRect().top, 0)).toBe(true)
    })
  })

  describe.skipIf(isJSDOM)('initial position', () => {
    it('shows the initialIndex row at the start of the first painted frame', async () => {
      await render(<Variable virtualizerProps={{ initialIndex: 500 }} />)
      await act(async () => {
        await waitSingleFrame()
      })

      expect(near(offsetIn(row(500), virtualizer()), 0)).toBe(true)
    })

    it('restores a snapshot of the offset and the measured sizes', async () => {
      const actionsRef: { current: any } = { current: null }
      const first = await render(<Variable virtualizerProps={{ actionsRef }} />)
      await act(async () => {
        actionsRef.current.scrollToIndex(700, { align: 'start' })
      })
      await waitFor(() => {
        expect(near(offsetIn(row(700), virtualizer()), 0)).toBe(true)
      })
      await settle()
      const snapshot = actionsRef.current.getSnapshot()
      expect(snapshot.offset).toBe(virtualizer().scrollTop)
      expect(Object.keys(snapshot.sizes).length).toBeGreaterThan(0)
      first.unmount()

      await render(<Variable virtualizerProps={{ initialSnapshot: snapshot }} />)

      expect(virtualizer().scrollTop).toBe(snapshot.offset)
      expect(near(offsetIn(row(700), virtualizer()), 0)).toBe(true)
    })
  })
})
