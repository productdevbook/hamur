import * as React from 'react'
import { describe, expect, it, vi } from 'vitest'
import { createRenderer } from '#test-utils'
import { act, screen } from '@mui/internal-test-utils'
import { Heatmap, byId, cell, focused, fullDate, grid, key, reasons, tabStops } from './fixtures'

/**
 * CalendarHeatmap: the grid's markup and names, the levels and the legend, the keys in both
 * orientations, the selection, ActiveDay and the server render. The decision of
 * `docs/design/log/calendar-heatmap-research.md`.
 */
describe('CalendarHeatmap', () => {
  const { render, renderToString } = createRenderer()

  describe('markup', () => {
    it('renders a table grid named by the range, with the root state attributes', async () => {
      await render(<Heatmap />)
      expect(grid()).toHaveAttribute('aria-label', 'Activity, March 1 – 31, 2026')
      expect(grid()).not.toHaveAttribute('aria-multiselectable')
      expect(grid()).not.toHaveAttribute('aria-readonly')
      expect(byId('root')).toHaveAttribute('data-orientation', 'horizontal')
      expect(byId('root')).toHaveAttribute('data-selection-mode', 'none')
      expect(byId('root')).not.toHaveAttribute('data-empty')
    })

    it('names the grid by its Caption while one is rendered', async () => {
      await render(<Heatmap caption />)
      const id = grid().getAttribute('aria-labelledby')!
      expect(document.getElementById(id)).toHaveTextContent('Contributions')
      expect(grid()).not.toHaveAttribute('aria-label')
    })

    it('names each day by its value and full date, today and an empty day included', async () => {
      await render(<Heatmap />)
      expect(cell('2026-03-02')).toHaveAttribute('aria-label', `10 on ${fullDate('2026-03-02')}`)
      expect(cell('2026-03-10')).toHaveAttribute(
        'aria-label',
        `4 on ${fullDate('2026-03-10')}, today`,
      )
      expect(cell('2026-03-10')).toHaveAttribute('aria-current', 'date')
      expect(cell('2026-03-05')).toHaveAttribute('aria-label', `No data on ${fullDate('2026-03-05')}`)
      expect(cell('2026-03-05')).toHaveAttribute('data-empty')
    })

    it('writes the level as a data attribute and a style variable', async () => {
      await render(<Heatmap />)
      expect(cell('2026-03-02')).toHaveAttribute('data-level', '4')
      expect(cell('2026-03-03')).toHaveAttribute('data-level', '1')
      expect(cell('2026-03-05')).toHaveAttribute('data-level', '0')
      expect(cell('2026-03-02').style.getPropertyValue('--calendar-heatmap-level')).toBe('4')
    })

    it('renders padding days outside the range with no tab index, name, level or aria-selected', async () => {
      await render(<Heatmap rootProps={{ selectionMode: 'single' }} />)
      const padding = cell('2026-04-01')
      expect(padding).toHaveAttribute('data-padding')
      expect(padding).not.toHaveAttribute('tabindex')
      expect(padding).not.toHaveAttribute('aria-label')
      expect(padding).not.toHaveAttribute('aria-selected')
      expect(padding).not.toHaveAttribute('data-level')
    })

    it('scopes the month headers to columns with the long name, and the weekdays to rows', async () => {
      await render(<Heatmap />)
      const month = grid().querySelector('th[data-month="2026-03"]')!
      expect(month).toHaveAttribute('scope', 'col')
      expect(month).toHaveAttribute('colspan', '5')
      expect(month).toHaveAttribute('aria-label', 'March')
      expect(month).toHaveTextContent('Mar')
      const monday = grid().querySelector('th[data-weekday="1"]')!
      expect(monday).toHaveAttribute('scope', 'row')
      expect(monday).toHaveAttribute('aria-label', 'Monday')
      expect(monday).toHaveTextContent('Mon')
      expect(grid().querySelector('th[data-weekday="0"]')).toHaveAttribute('data-weekend')
    })

    it('scopes them the other way in the vertical orientation', async () => {
      await render(<Heatmap rootProps={{ orientation: 'vertical' }} />)
      expect(byId('root')).toHaveAttribute('data-orientation', 'vertical')
      const month = grid().querySelector('th[data-month="2026-03"]')!
      expect(month).toHaveAttribute('scope', 'row')
      expect(month).toHaveAttribute('rowspan', '5')
      expect(grid().querySelector('th[data-weekday="1"]')).toHaveAttribute('scope', 'col')
    })

    it('starts the week on firstDayOfWeek', async () => {
      await render(<Heatmap rootProps={{ firstDayOfWeek: 1 }} />)
      expect(cell('2026-02-23')).toHaveAttribute('data-padding')
      expect(grid().querySelector('[data-date="2026-03-01"]')).not.toBe(null)
      expect(grid().querySelector('[data-date="2026-02-22"]')).toBe(null)
    })
  })

  describe('legend', () => {
    it('writes the values each level covers and describes each day by its level', async () => {
      await render(<Heatmap />)
      expect(byId('level-0')).toHaveTextContent('None')
      expect(byId('level-1')).toHaveTextContent('1 to 2')
      expect(byId('level-4')).toHaveTextContent('8 to 10')
      expect(byId('level-4')).toHaveAttribute('data-level', '4')
      expect(cell('2026-03-02')).toHaveAttribute('aria-describedby', byId('level-4').id)
      expect(cell('2026-03-05')).toHaveAttribute('aria-describedby', byId('level-0').id)
    })

    it('describes no day without a Legend', async () => {
      await render(<Heatmap legend={false} />)
      expect(cell('2026-03-02')).not.toHaveAttribute('aria-describedby')
    })

    it('maps values with getLevel and the labels', async () => {
      await render(
        <Heatmap
          rootProps={{
            levels: 3,
            getLevel: (value: number) => (value >= 5 ? 2 : 1),
            getAriaValueText: (value: number) => `${value} commits`,
          }}
        />,
      )
      expect(cell('2026-03-02')).toHaveAttribute('data-level', '2')
      expect(cell('2026-03-10')).toHaveAttribute('data-level', '1')
      expect(cell('2026-03-02')).toHaveAttribute(
        'aria-label',
        `10 commits on ${fullDate('2026-03-02')}`,
      )
    })
  })

  describe('keyboard', () => {
    it('holds one tab stop, on today', async () => {
      await render(<Heatmap />)
      expect(tabStops()).toEqual(['2026-03-10'])
    })

    it('holds the tab stop on the range end without today in the range', async () => {
      await render(<Heatmap rootProps={{ today: '2026-05-01' }} />)
      expect(tabStops()).toEqual(['2026-03-31'])
    })

    it('moves a day with Up and Down and a week with Left and Right in the horizontal grid', async () => {
      await render(<Heatmap />)
      await key(cell('2026-03-10'), 'ArrowDown')
      expect(focused()).toBe('2026-03-11')
      await key(cell('2026-03-11'), 'ArrowRight')
      expect(focused()).toBe('2026-03-18')
      await key(cell('2026-03-18'), 'ArrowUp')
      expect(focused()).toBe('2026-03-17')
      await key(cell('2026-03-17'), 'ArrowLeft')
      expect(focused()).toBe('2026-03-10')
      expect(tabStops()).toEqual(['2026-03-10'])
    })

    it('moves a week with Down and a day with Right in the vertical grid', async () => {
      await render(<Heatmap rootProps={{ orientation: 'vertical' }} />)
      await key(cell('2026-03-10'), 'ArrowDown')
      expect(focused()).toBe('2026-03-17')
      await key(cell('2026-03-17'), 'ArrowRight')
      expect(focused()).toBe('2026-03-18')
    })

    it('goes to the range ends with Ctrl+Home and Ctrl+End and stays inside the range', async () => {
      await render(<Heatmap />)
      await key(cell('2026-03-10'), 'End', { ctrlKey: true })
      expect(focused()).toBe('2026-03-31')
      await key(cell('2026-03-31'), 'ArrowRight')
      expect(focused()).toBe('2026-03-31')
      await key(cell('2026-03-31'), 'Home', { ctrlKey: true })
      expect(focused()).toBe('2026-03-01')
    })

    it('goes to the week ends with Home and End and a month back with PageUp', async () => {
      await render(<Heatmap rootProps={{ start: '2026-01-01' }} />)
      await key(cell('2026-03-10'), 'End')
      expect(focused()).toBe('2026-03-14')
      await key(cell('2026-03-14'), 'Home')
      expect(focused()).toBe('2026-03-08')
      await key(cell('2026-03-08'), 'PageUp')
      expect(focused()).toBe('2026-02-08')
    })

    it('reports the focused day and clears it when focus leaves', async () => {
      const onHighlightChange = vi.fn()
      const { user } = await render(<Heatmap rootProps={{ onHighlightChange }} />)
      await key(cell('2026-03-10'), 'ArrowDown')
      expect(onHighlightChange).toHaveBeenLastCalledWith('2026-03-11')
      expect(cell('2026-03-11')).toHaveAttribute('data-highlighted')
      await user.click(byId('after'))
      expect(onHighlightChange).toHaveBeenLastCalledWith(null)
    })

    it('focuses no day on mount', async () => {
      await render(<Heatmap />)
      expect(focused()).toBe(null)
    })
  })

  describe('selection', () => {
    it('selects a day on click and Enter, with explicit aria-selected', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Heatmap rootProps={{ selectionMode: 'single', onValueChange }} />)
      expect(cell('2026-03-05')).toHaveAttribute('aria-selected', 'false')
      await user.click(cell('2026-03-05'))
      expect(onValueChange.mock.calls[0][0]).toBe('2026-03-05')
      expect(cell('2026-03-05')).toHaveAttribute('aria-selected', 'true')
      expect(cell('2026-03-05')).toHaveAttribute('data-selected')
      expect(cell('2026-03-05')).toHaveAttribute(
        'aria-label',
        `No data on ${fullDate('2026-03-05')}, selected`,
      )
      await key(cell('2026-03-05'), 'ArrowDown')
      await key(cell('2026-03-06'), 'Enter')
      expect(onValueChange.mock.calls[1][0]).toBe('2026-03-06')
      expect(reasons(onValueChange)).toEqual(['pointer', 'keyboard'])
    })

    it('keeps the value when the change is canceled', async () => {
      const { user } = await render(
        <Heatmap
          rootProps={{
            selectionMode: 'single',
            onValueChange: (_: unknown, details: { cancel(): void }) => details.cancel(),
          }}
        />,
      )
      await user.click(cell('2026-03-05'))
      expect(cell('2026-03-05')).toHaveAttribute('aria-selected', 'false')
    })

    it('follows a controlled value', async () => {
      function Controlled() {
        const [value, setValue] = React.useState<string | null>('2026-03-12')
        return (
          <React.Fragment>
            <Heatmap rootProps={{ selectionMode: 'single', value, onValueChange: setValue }} />
            <button type="button" data-testid="clear" onClick={() => setValue(null)}>
              Clear
            </button>
          </React.Fragment>
        )
      }
      const { user } = await render(<Controlled />)
      expect(cell('2026-03-12')).toHaveAttribute('aria-selected', 'true')
      expect(tabStops()).toEqual(['2026-03-12'])
      await user.click(byId('clear'))
      expect(cell('2026-03-12')).toHaveAttribute('aria-selected', 'false')
    })

    it('selects a range in two presses, announced in a status region, and Escape cancels', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Heatmap rootProps={{ selectionMode: 'range', onValueChange }} />)
      expect(grid()).toHaveAttribute('aria-multiselectable', 'true')
      const status = screen.getByRole('status')
      await user.click(cell('2026-03-03'))
      expect(onValueChange).not.toHaveBeenCalled()
      expect(status.textContent).toContain('March 3, 2026')
      await key(cell('2026-03-03'), 'Escape')
      expect(status.textContent).not.toContain('March 3, 2026')
      await user.click(cell('2026-03-03'))
      await user.click(cell('2026-03-06'))
      expect(onValueChange.mock.calls[0][0]).toEqual({ start: '2026-03-03', end: '2026-03-06' })
      expect(cell('2026-03-03')).toHaveAttribute('data-range-start')
      expect(cell('2026-03-04')).toHaveAttribute('data-in-range')
      expect(cell('2026-03-06')).toHaveAttribute('data-range-end')
    })

    it('renders no status region without range selection', async () => {
      await render(<Heatmap rootProps={{ selectionMode: 'single' }} />)
      expect(screen.queryByRole('status')).toBe(null)
    })

    it('writes no aria-selected and selects nothing without selection', async () => {
      const { user } = await render(<Heatmap />)
      await user.click(cell('2026-03-05'))
      expect(cell('2026-03-05')).not.toHaveAttribute('aria-selected')
      expect(cell('2026-03-05')).not.toHaveAttribute('data-selected')
    })
  })

  describe('active day', () => {
    it('shows the focused day, hidden from assistive technology', async () => {
      await render(<Heatmap />)
      expect(byId('active')).toHaveAttribute('aria-hidden', 'true')
      expect(byId('active')).toHaveAttribute('data-empty')
      await key(cell('2026-03-10'), 'ArrowUp')
      expect(byId('active')).toHaveTextContent(`No data on ${fullDate('2026-03-09')}`)
      expect(byId('active')).not.toHaveAttribute('data-empty')
    })

    it('shows the hovered day', async () => {
      const { user } = await render(<Heatmap />)
      await user.hover(cell('2026-03-02'))
      expect(byId('active')).toHaveTextContent(`10 on ${fullDate('2026-03-02')}`)
    })
  })

  describe('server render', () => {
    it('renders the weeks of a given range and writes no reference to an absent element', async () => {
      const { container, hydrate } = await renderToString(<Heatmap caption />)
      expect(container.querySelector('[data-date="2026-03-10"]')).not.toBe(null)
      for (const element of container.querySelectorAll('[aria-describedby],[aria-labelledby]')) {
        for (const name of ['aria-describedby', 'aria-labelledby']) {
          const ids = element.getAttribute(name)?.split(/\s+/).filter(Boolean) ?? []
          for (const id of ids) expect(container.querySelector(`[id="${id}"]`)).not.toBe(null)
        }
      }
      hydrate()
      await act(async () => {})
      expect(cell('2026-03-02')).toHaveAttribute('aria-describedby', byId('level-4').id)
    })

    it('renders no weeks on the server without an end or today', async () => {
      const { container } = await renderToString(
        <Heatmap rootProps={{ end: undefined, today: undefined }} />,
      )
      expect(container.querySelector('[role="gridcell"]')).toBe(null)
      expect(container.querySelector('[role="grid"]')).not.toBe(null)
    })

    it('reads today after mount when neither end nor today is given', async () => {
      await render(<Heatmap rootProps={{ start: undefined, end: undefined, today: undefined }} />)
      await act(async () => {})
      expect(grid().querySelectorAll('[role="gridcell"]:not([data-padding])').length).toBeGreaterThan(360)
    })
  })
})
