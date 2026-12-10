import { describe, expect, it } from 'vitest'
import { createRenderer } from '#test-utils'
import { screen } from '@mui/internal-test-utils'
import {
  Done,
  Group,
  Indeterminate,
  TASK_NAMES,
  Tasks,
  ariaAttributes,
  everyPart,
  expectShares,
  indicator,
  indicators,
  item,
  itemLabel,
  itemValue,
  label,
  percent,
  root,
  statusesOf,
  total,
  track,
  variables,
} from './fixtures'

/**
 * The behavior tests of ProgressGroup. Upstream has no group of progress bars, so this file is the
 * spec (decision 55, `docs/design/log/meter-group.md`): it is written once in the neutral form and
 * runs on every adapter and on the React mirror. The parts it shares with MeterGroup (labelling,
 * the running sum, overflow, entries, formatting) are covered in full by the MeterGroup suite;
 * here they are checked once each for the progress bar role, next to the statuses of row 11 and
 * the indeterminate group of row 23.
 *
 * Expected text is formatted with `Intl.NumberFormat` in the runtime default locale and the
 * component's options (`percent()`), never a hardcoded locale. The development warnings (row 30)
 * are the React adapter's own tests.
 */

const show = (formatted: string | null, value: number | null) => `${formatted}|${String(value)}`

describe('<ProgressGroup />', () => {
  const { render, renderToString } = createRenderer()

  describe('markup', () => {
    it('renders the root as a group named by the Label, with no aria-value attributes', async () => {
      await render(<Tasks />)

      expect(root().tagName).toBe('DIV')
      expect(screen.getByRole('group', { name: 'Files' })).toBe(root())
      expect(root()).toHaveAttribute('aria-labelledby', label().id)
      expect(new Set(ariaAttributes(root()))).toEqual(new Set(['aria-labelledby', 'role']))
      expect(label()).not.toHaveAttribute('role')
    })

    it('renders one progressbar per Item with the range attributes and a name from its ItemLabel', async () => {
      await render(<Tasks />)

      const bars = screen.getAllByRole('progressbar')
      expect(bars).toEqual([item(0), item(1), item(2)])
      TASK_NAMES.forEach((name, index) => {
        expect(item(index)).toHaveAttribute('aria-valuemin', '0')
        expect(item(index)).toHaveAttribute('aria-valuemax', '100')
        expect(item(index)).toHaveAttribute('aria-labelledby', itemLabel(index).id)
        expect(screen.getByRole('progressbar', { name })).toBe(item(index))
      })
      expect(bars.map((element) => element.getAttribute('aria-valuenow'))).toEqual(['80', '5', '3'])
      expect(bars.map((element) => element.getAttribute('aria-valuetext'))).toEqual([
        percent(0.8),
        percent(0.05),
        percent(0.03),
      ])
      expect(screen.queryAllByRole('meter')).toHaveLength(0)
    })

    it('renders the ItemLabel as presentation, the ItemValue aria-hidden and the hidden "x" last', async () => {
      await render(<Tasks />)

      expect(itemLabel(0)).toHaveAttribute('role', 'presentation')
      expect(itemValue(0)).toHaveAttribute('aria-hidden', 'true')
      expect(itemValue(0).textContent).toBe(percent(0.8))
      const last = item(0).lastElementChild as HTMLElement
      expect(last).toHaveAttribute('role', 'presentation')
      expect(last.textContent).toBe('x')
    })

    it('renders the Track and Indicators with no aria attributes, and the total as text that is not aria-hidden', async () => {
      await render(<Tasks />)

      expect(ariaAttributes(track())).toEqual([])
      for (const element of indicators()) {
        expect(ariaAttributes(element)).toEqual([])
        expect(element.textContent).toBe('')
      }
      expect(total().tagName).toBe('SPAN')
      expect(total()).not.toHaveAttribute('aria-hidden')
      expect(total().textContent).toBe(percent(0.88))
    })

    it('writes data-index on each Item and Indicator', async () => {
      await render(<Tasks />)

      for (const index of [0, 1, 2]) {
        expect(item(index)).toHaveAttribute('data-index', String(index))
        expect(indicator(index)).toHaveAttribute('data-index', String(index))
      }
    })
  })

  describe('layout', () => {
    it('places each Indicator from the running sum with the progress-group variables', async () => {
      await render(<Tasks />)

      expectShares(indicators(), [
        [0, 80],
        [80, 5],
        [85, 3],
      ])
      expect(indicator(1).style.getPropertyValue('--meter-group-indicator-start')).toBe('')
      expect(indicator(1).style.getPropertyValue('inset-inline-start')).toBe(
        variables(indicator(1)).start,
      )
      expect(indicator(1).style.width).toBe(variables(indicator(1)).size)
      expect(indicator(1).style.height).toBe('inherit')
    })

    it('draws a zero entry at 0% with data-empty', async () => {
      await render(<Group value={[40, 0, 20]} />)

      expect(indicator(1).style.width).toBe('0%')
      expect(indicator(1)).toHaveAttribute('data-empty')
      expect(indicator(0)).not.toHaveAttribute('data-empty')
      expect(item(1)).toHaveAttribute('aria-valuenow', '0')
    })

    it('counts a non-finite entry as 0, not as indeterminate', async () => {
      await render(<Group value={[Number.NaN, 50]} />)

      expect(item(0)).toHaveAttribute('aria-valuenow', '0')
      expect(item(0)).toHaveAttribute('aria-valuetext', percent(0))
      expect(statusesOf(item(0))).toEqual(['progressing'])
      expect(indicator(0)).toHaveAttribute('data-empty')
      expectShares(indicators(), [
        [0, 0],
        [0, 50],
      ])
    })
  })

  describe('status', () => {
    it('writes data-progressing on every part while the total is below max', async () => {
      await render(<Tasks />)

      for (const element of everyPart(3)) {
        expect(statusesOf(element)).toEqual(['progressing'])
      }
    })

    it('writes data-complete on every part when the total reaches max', async () => {
      await render(<Done />)

      for (const element of everyPart(2)) {
        expect(statusesOf(element)).toEqual(['complete'])
      }
      expect(document.querySelectorAll('[data-overflow]')).toHaveLength(0)
    })

    it('is complete and overflowing when the total exceeds max', async () => {
      await render(<Group value={[90, 30]} />)

      for (const element of everyPart(2)) {
        expect(statusesOf(element)).toEqual(['complete'])
      }
      for (const element of [root(), label(), total(), track(), item(0), indicator(1)]) {
        expect(element).toHaveAttribute('data-overflow')
      }
      expectShares(indicators(), [
        [0, 75],
        [75, 25],
      ])
      expect(item(0)).toHaveAttribute('aria-valuenow', '90')
      expect(item(1)).toHaveAttribute('aria-valuenow', '30')
      expect(total().textContent).toBe(percent(1.2))
    })

    it('follows a new value through progressing, complete and indeterminate', async () => {
      const { setProps } = await render(<Group value={[40, 20]} />)
      expect(statusesOf(root())).toEqual(['progressing'])

      await setProps({ value: [60, 40] })
      expect(statusesOf(root())).toEqual(['complete'])
      expect(statusesOf(itemValue(1))).toEqual(['complete'])
      expect(item(1)).toHaveAttribute('aria-valuenow', '40')

      await setProps({ value: null, count: 2 })
      expect(statusesOf(root())).toEqual(['indeterminate'])
      expect(statusesOf(itemValue(1))).toEqual(['indeterminate'])
      expect(item(1)).not.toHaveAttribute('aria-valuenow')
    })

    it('passes each part its status in className', async () => {
      await render(
        <Group
          value={[90, 30]}
          rootProps={{ className: (state: any) => `${state.status} overflow-${state.overflow}` }}
          itemProps={{ 1: { className: (state: any) => `${state.status} index-${state.index}` } }}
          indicatorProps={{
            0: {
              className: (state: any) =>
                `${state.status} index-${state.index} empty-${state.empty} overflow-${state.overflow}`,
            },
          }}
        />,
      )

      expect(root()).toHaveClass('complete', 'overflow-true')
      expect(item(1)).toHaveClass('complete', 'index-1')
      expect(indicator(0)).toHaveClass('complete', 'index-0', 'empty-false', 'overflow-true')
    })
  })

  describe('indeterminate', () => {
    it('renders each Item as a progressbar with no aria-valuenow and the indeterminate text', async () => {
      await render(<Indeterminate />)

      const bars = screen.getAllByRole('progressbar')
      expect(bars).toHaveLength(3)
      for (const element of bars) {
        expect(element).not.toHaveAttribute('aria-valuenow')
        expect(element).toHaveAttribute('aria-valuetext', 'indeterminate progress')
      }
      expect(screen.getByRole('progressbar', { name: 'Processing' })).toBe(item(1))
    })

    it('writes data-indeterminate on every part', async () => {
      await render(<Indeterminate />)

      for (const element of everyPart(3)) {
        expect(statusesOf(element)).toEqual(['indeterminate'])
      }
      expect(document.querySelectorAll('[data-overflow]')).toHaveLength(0)
    })

    it('gives the Indicators no inline style and no variables', async () => {
      await render(<Indeterminate />)

      for (const element of indicators()) {
        expect(element.style.width).toBe('')
        expect(element.style.getPropertyValue('inset-inline-start')).toBe('')
        expect(variables(element)).toEqual({ start: '', size: '' })
      }
    })

    it('renders no text in the Value and the ItemValues', async () => {
      await render(<Indeterminate />)

      expect(total().textContent).toBe('')
      expect(itemValue(0).textContent).toBe('')
    })

    it("passes the Value's and the ItemValues' children 'indeterminate' and null", async () => {
      await render(
        <Indeterminate valueProps={{ children: show }} itemValueProps={{ children: show }} />,
      )

      expect(total().textContent).toBe('indeterminate|null')
      expect(itemValue(2).textContent).toBe('indeterminate|null')
    })

    it('passes getAriaValueText an empty formatted value, null and the index', async () => {
      await render(
        <Indeterminate
          rootProps={{
            getAriaValueText: (formatted: string, value: number | null, index: number) =>
              `${index}:${String(value)}:[${formatted}]`,
          }}
        />,
      )

      expect(item(1)).toHaveAttribute('aria-valuetext', '1:null:[]')
    })
  })

  describe('values and formatting', () => {
    it('passes getAriaValueText the formatted value, the raw entry and the index', async () => {
      await render(
        <Tasks
          value={[80, -5, 3]}
          rootProps={{
            getAriaValueText: (formatted: string, value: number | null, index: number) =>
              `${index}:${String(value)}:${formatted}`,
          }}
        />,
      )

      expect(item(0)).toHaveAttribute('aria-valuetext', `0:80:${percent(0.8)}`)
      expect(item(1)).toHaveAttribute('aria-valuetext', `1:-5:${percent(0)}`)
    })

    it('formats the Items and the total with format and locale', async () => {
      const format: Intl.NumberFormatOptions = {
        style: 'unit',
        unit: 'megabyte',
        maximumFractionDigits: 1,
      }
      await render(<Tasks value={[80.5, 5, 3]} rootProps={{ format, locale: 'de-DE' }} />)

      const formatter = new Intl.NumberFormat('de-DE', format)
      expect(item(0)).toHaveAttribute('aria-valuetext', formatter.format(80.5))
      expect(itemValue(0).textContent).toBe(formatter.format(80.5))
      expect(total().textContent).toBe(formatter.format(88.5))
    })

    it("passes the Value's children the formatted total and the total", async () => {
      await render(
        <Tasks
          valueProps={{
            children: (formatted: string | null, value: number | null) =>
              `${formatted} (${String(value)})`,
          }}
        />,
      )

      expect(total().textContent).toBe(`${percent(0.88)} (88)`)
    })
  })

  describe('server rendering', () => {
    it('renders the roles, the values, the statuses and the indicator styles on the server', async () => {
      const { container } = await renderToString(<Tasks />)

      const bars = Array.from(container.querySelectorAll('[role="progressbar"]'))
      expect(bars.map((element) => element.getAttribute('aria-valuenow'))).toEqual(['80', '5', '3'])
      expect(container.querySelector('[role="group"]')).toHaveAttribute('data-progressing')
      const drawn = Array.from(
        container.querySelectorAll<HTMLElement>('[data-testid^="indicator-"]'),
      )
      expectShares(drawn, [
        [0, 80],
        [80, 5],
        [85, 3],
      ])
    })
  })
})
