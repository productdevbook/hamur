import { describe, expect, it } from 'vitest'
import { createRenderer, isJSDOM, mockRuntimeLocale } from '#test-utils'
import { screen } from '@mui/internal-test-utils'
import {
  Empty,
  FORMATTED_OPTIONS,
  Formatted,
  Group,
  HiddenItems,
  Overflow,
  STORAGE_NAMES,
  Storage,
  Thirds,
  WithZero,
  ariaAttributes,
  expectShares,
  indicator,
  indicators,
  item,
  itemLabel,
  itemValue,
  label,
  percent,
  root,
  total,
  track,
  variables,
} from './fixtures'

/**
 * The behavior tests of MeterGroup. Upstream has no group of meters, so this file is the spec
 * (decision 55, `docs/design/log/meter-group.md`: the rows, the API and the neutral suite plan, on
 * top of `meter-group-research.md`): it is written once in the neutral form and runs on every
 * adapter and on the React mirror.
 *
 * Expected text is formatted with `Intl.NumberFormat` in the runtime default locale and the
 * component's options (`percent()`), never a hardcoded locale, except where a test passes
 * `locale`. Indicator positions are read from the CSS variables, which keep the number as written:
 * the CSSOM serializes `width` with six significant digits, so an unrounded share is checked
 * through the variables. The development warnings (row 30) are the React adapter's own tests.
 */

const parse = (text: string) => Number.parseFloat(text)

describe('<MeterGroup />', () => {
  const { render, renderToString } = createRenderer()

  describe('markup', () => {
    it('renders the root as a div with role group named by the Label, with no aria-value attributes', async () => {
      await render(<Storage />)

      expect(root().tagName).toBe('DIV')
      expect(root()).toHaveAttribute('role', 'group')
      expect(label().id).not.toBe('')
      expect(root()).toHaveAttribute('aria-labelledby', label().id)
      expect(screen.getByRole('group', { name: 'Storage' })).toBe(root())
      expect(new Set(ariaAttributes(root()))).toEqual(new Set(['aria-labelledby', 'role']))
    })

    it('renders the Label as a span with no role', async () => {
      await render(<Storage />)

      expect(label().tagName).toBe('SPAN')
      expect(label()).not.toHaveAttribute('role')
    })

    it("uses the Label's own id", async () => {
      await render(<Storage labelProps={{ id: 'storage-label' }} />)

      expect(label()).toHaveAttribute('id', 'storage-label')
      expect(root()).toHaveAttribute('aria-labelledby', 'storage-label')
    })

    it('writes no aria-labelledby without a Label, and keeps an aria-label given to the root', async () => {
      await render(<Storage noLabel rootProps={{ 'aria-label': 'Disk usage' }} />)

      expect(root()).not.toHaveAttribute('aria-labelledby')
      expect(screen.getByRole('group', { name: 'Disk usage' })).toBe(root())
    })

    it('renders one meter per Item with the range attributes and a name from its ItemLabel', async () => {
      await render(<Storage />)

      const meters = screen.getAllByRole('meter')
      expect(meters).toEqual([item(0), item(1), item(2)])
      STORAGE_NAMES.forEach((name, index) => {
        const element = item(index)
        expect(element.tagName).toBe('DIV')
        expect(element).toHaveAttribute('aria-valuemin', '0')
        expect(element).toHaveAttribute('aria-valuemax', '256')
        expect(itemLabel(index).id).not.toBe('')
        expect(element).toHaveAttribute('aria-labelledby', itemLabel(index).id)
        expect(screen.getByRole('meter', { name })).toBe(element)
      })
      expect(meters.map((element) => element.getAttribute('aria-valuenow'))).toEqual([
        '20',
        '40',
        '10',
      ])
      expect(meters.map((element) => element.getAttribute('aria-valuetext'))).toEqual([
        percent(20 / 256),
        percent(40 / 256),
        percent(10 / 256),
      ])
    })

    it("uses an ItemLabel's own id", async () => {
      await render(<Storage itemLabelProps={{ 1: { id: 'photos-label' } }} />)

      expect(itemLabel(1)).toHaveAttribute('id', 'photos-label')
      expect(item(1)).toHaveAttribute('aria-labelledby', 'photos-label')
    })

    it('names an Item without an ItemLabel by its own aria-label', async () => {
      await render(
        <Group value={[10, 20]} noItemLabels itemProps={{ 0: { 'aria-label': 'Apps' } }} />,
      )

      expect(item(0)).not.toHaveAttribute('aria-labelledby')
      expect(screen.getByRole('meter', { name: 'Apps' })).toBe(item(0))
    })

    it('renders the ItemLabel as a presentation span and the ItemValue as an aria-hidden span', async () => {
      await render(<Storage />)

      expect(itemLabel(1).tagName).toBe('SPAN')
      expect(itemLabel(1)).toHaveAttribute('role', 'presentation')
      expect(itemValue(1).tagName).toBe('SPAN')
      expect(itemValue(1)).toHaveAttribute('aria-hidden', 'true')
      expect(itemValue(1).textContent).toBe(percent(40 / 256))
    })

    it('ends each Item with the visually hidden presentation text "x"', async () => {
      await render(<Storage />)

      for (const index of [0, 1, 2]) {
        const last = item(index).lastElementChild as HTMLElement
        expect(last).not.toBe(itemValue(index))
        expect(last.tagName).toBe('SPAN')
        expect(last).toHaveAttribute('role', 'presentation')
        expect(last.textContent).toBe('x')
      }
    })

    it('renders the Track and the Indicators as divs with no role, no aria attributes and no text', async () => {
      await render(<Storage />)

      expect(track().tagName).toBe('DIV')
      expect(ariaAttributes(track())).toEqual([])
      expect(indicators()).toHaveLength(3)
      for (const element of indicators()) {
        expect(element.tagName).toBe('DIV')
        expect(ariaAttributes(element)).toEqual([])
        expect(element.textContent).toBe('')
      }
      expect(item(0).contains(indicator(0))).toBe(false)
    })

    it('renders the total Value as a span of text that is not aria-hidden', async () => {
      await render(<Storage />)

      expect(total().tagName).toBe('SPAN')
      expect(total()).not.toHaveAttribute('aria-hidden')
      expect(total()).not.toHaveAttribute('role')
      expect(total().textContent).toBe(percent(70 / 256))
    })

    it('writes data-index on each Item and Indicator', async () => {
      await render(<Storage />)

      for (const index of [0, 1, 2]) {
        expect(item(index)).toHaveAttribute('data-index', String(index))
        expect(indicator(index)).toHaveAttribute('data-index', String(index))
      }
    })

    it('keeps an aria-valuetext given to one Item over the default and getAriaValueText', async () => {
      await render(
        <Storage
          rootProps={{ getAriaValueText: (formatted: string) => `${formatted} used` }}
          itemProps={{ 1: { 'aria-valuetext': 'forty gigabytes' } }}
        />,
      )

      expect(item(1)).toHaveAttribute('aria-valuetext', 'forty gigabytes')
      expect(item(0)).toHaveAttribute('aria-valuetext', `${percent(20 / 256)} used`)
    })

    it('takes the value of an Item from its index, not from its position', async () => {
      await render(<Storage order={[2, 0, 1]} />)

      const meters = screen.getAllByRole('meter')
      expect(meters).toEqual([item(2), item(0), item(1)])
      expect(meters.map((element) => element.getAttribute('aria-valuenow'))).toEqual([
        '10',
        '20',
        '40',
      ])
      expect(screen.getByRole('meter', { name: 'System' })).toHaveAttribute('aria-valuenow', '10')
    })

    it('keeps visually hidden Items in the accessibility tree with their name and value', async () => {
      await render(<HiddenItems />)

      expect(item(0).style.position).toBe('absolute')
      expect(item(0).style.width).toBe('1px')
      expect(screen.getByRole('meter', { name: 'Photos' })).toHaveAttribute('aria-valuenow', '40')
      expect(screen.getAllByRole('meter')).toHaveLength(3)
    })
  })

  describe('layout', () => {
    it('places each Indicator from the running sum of the earlier entries', async () => {
      await render(<Storage />)

      expect(indicators().map(variables)).toEqual([
        { start: '0%', size: '7.8125%' },
        { start: '7.8125%', size: '15.625%' },
        { start: '23.4375%', size: '3.90625%' },
      ])
    })

    it('writes the variables and the inline position as the same numbers', async () => {
      await render(<Storage />)

      for (const element of indicators()) {
        const { start, size } = variables(element)
        expect(element.style.getPropertyValue('inset-inline-start')).toBe(start)
        expect(element.style.width).toBe(size)
        expect(element.style.height).toBe('inherit')
      }
    })

    it('does not round the shares: thirds are 100/3% each and the last ends at 100%', async () => {
      await render(<Thirds />)

      const shares = indicators().map(variables)
      for (const { size } of shares) {
        expect(parse(size)).toBeCloseTo(100 / 3, 10)
      }
      expect(parse(shares[1].start)).toBeCloseTo(100 / 3, 10)
      expect(parse(shares[2].start)).toBeCloseTo(200 / 3, 10)
      expect(parse(shares[2].start) + parse(shares[2].size)).toBeCloseTo(100, 10)
    })

    it('draws a zero entry at 0% with data-empty, and keeps its Item at aria-valuenow 0', async () => {
      await render(<WithZero />)

      expect(indicator(0).style.width).toBe('0%')
      expect(indicator(2).style.width).toBe('0%')
      expect(indicator(0)).toHaveAttribute('data-empty')
      expect(indicator(2)).toHaveAttribute('data-empty')
      expect(indicator(1)).not.toHaveAttribute('data-empty')
      expectShares(indicators(), [
        [0, 0],
        [0, 30],
        [30, 0],
      ])
      expect(item(0)).toHaveAttribute('aria-valuenow', '0')
      expect(item(2)).toHaveAttribute('aria-valuenow', '0')
      expect(item(0)).not.toHaveAttribute('data-empty')
      expect(screen.getAllByRole('meter')).toHaveLength(3)
    })

    it('positions with inset-inline-start, not left or right, in a right-to-left document', async () => {
      await render(
        <div dir="rtl">
          <Storage />
        </div>,
      )

      expect(indicator(1).style.getPropertyValue('inset-inline-start')).toBe('7.8125%')
      expect(indicator(1).style.left).toBe('')
      expect(indicator(1).style.right).toBe('')
    })

    it('follows a new value', async () => {
      const { setProps } = await render(<Storage />)

      await setProps({ value: [100, 28, 0] })

      expect(indicators().map(variables)).toEqual([
        { start: '0%', size: '39.0625%' },
        { start: '39.0625%', size: '10.9375%' },
        { start: '50%', size: '0%' },
      ])
      expect(indicator(2)).toHaveAttribute('data-empty')
      expect(item(0)).toHaveAttribute('aria-valuenow', '100')
      expect(item(0)).toHaveAttribute('aria-valuetext', percent(100 / 256))
      expect(itemValue(1).textContent).toBe(percent(28 / 256))
      expect(total().textContent).toBe(percent(128 / 256))
    })

    describe.skipIf(isJSDOM)('in a browser', () => {
      it.each([
        { name: 'left to right', dir: 'ltr' },
        { name: 'right to left', dir: 'rtl' },
      ])(
        'draws the segments from the inline start of a positioned Track, $name',
        async ({ dir }) => {
          await render(
            <div dir={dir}>
              <Storage
                trackProps={{ style: { position: 'relative', width: '256px', height: '8px' } }}
                indicatorProps={{
                  0: { style: { position: 'absolute' } },
                  1: { style: { position: 'absolute' } },
                  2: { style: { position: 'absolute' } },
                }}
              />
            </div>,
          )

          const box = track().getBoundingClientRect()
          const offsets = indicators().map((element) => {
            const rect = element.getBoundingClientRect()
            return dir === 'ltr' ? rect.left - box.left : box.right - rect.right
          })
          expect(offsets).toEqual([0, 20, 60])
          expect(indicators().map((element) => element.getBoundingClientRect().width)).toEqual([
            20, 40, 10,
          ])
          expect(indicators().map((element) => element.getBoundingClientRect().height)).toEqual([
            8, 8, 8,
          ])
        },
      )
    })
  })

  describe('overflow', () => {
    it('writes data-overflow on the root, Label, Value, Track, Items and Indicators while the total exceeds max', async () => {
      await render(<Overflow />)

      for (const element of [root(), label(), total(), track(), item(0), item(1)]) {
        expect(element).toHaveAttribute('data-overflow')
      }
      expect(indicator(0)).toHaveAttribute('data-overflow')
      expect(indicator(1)).toHaveAttribute('data-overflow')
    })

    it('writes no data-overflow on ItemLabel and ItemValue, which keep Meter state', async () => {
      await render(<Overflow />)

      expect(root()).toHaveAttribute('data-overflow')
      expect(itemLabel(0)).not.toHaveAttribute('data-overflow')
      expect(itemValue(0)).not.toHaveAttribute('data-overflow')
    })

    it('writes data-overflow on no part while the total is within max', async () => {
      await render(<Storage />)

      expect(document.querySelectorAll('[data-overflow]')).toHaveLength(0)
    })

    it('writes no data-overflow when the total equals max', async () => {
      await render(<Group value={[60, 40]} />)

      expect(document.querySelectorAll('[data-overflow]')).toHaveLength(0)
      expect(
        parse(variables(indicator(1)).start) + parse(variables(indicator(1)).size),
      ).toBeCloseTo(100, 10)
    })

    it('scales the drawing to the total so the segments keep their proportions and fill the Track', async () => {
      await render(<Overflow />)

      expect(indicators().map(variables)).toEqual([
        { start: '0%', size: '50%' },
        { start: '50%', size: '50%' },
      ])
    })

    it('keeps aria-valuenow at each value and the total unclamped', async () => {
      await render(<Overflow />)

      expect(item(0)).toHaveAttribute('aria-valuenow', '60')
      expect(item(1)).toHaveAttribute('aria-valuenow', '60')
      expect(item(0)).toHaveAttribute('aria-valuetext', percent(0.6))
      expect(total().textContent).toBe(percent(1.2))
    })

    it("clamps an Item's aria-valuenow and text to max when its own value exceeds max", async () => {
      await render(<Group value={[150, 50]} />)

      expect(item(0)).toHaveAttribute('aria-valuenow', '100')
      expect(item(0)).toHaveAttribute('aria-valuetext', percent(1))
      expect(itemValue(0).textContent).toBe(percent(1))
      expect(indicators().map(variables)).toEqual([
        { start: '0%', size: '75%' },
        { start: '75%', size: '25%' },
      ])
    })

    it('adds and removes data-overflow as the total crosses max', async () => {
      const { setProps } = await render(<Group value={[40, 40]} />)
      expect(root()).not.toHaveAttribute('data-overflow')

      await setProps({ value: [80, 40] })
      expect(root()).toHaveAttribute('data-overflow')
      expect(indicator(0)).toHaveAttribute('data-overflow')

      await setProps({ value: [20, 40] })
      expect(root()).not.toHaveAttribute('data-overflow')
      expect(indicator(0)).not.toHaveAttribute('data-overflow')
    })
  })

  describe('entries', () => {
    it.each([
      { name: 'NaN', entry: Number.NaN },
      { name: 'Infinity', entry: Number.POSITIVE_INFINITY },
      { name: '-Infinity', entry: Number.NEGATIVE_INFINITY },
      { name: 'a negative number', entry: -5 },
    ])('draws and reads $name as 0', async ({ entry }) => {
      await render(<Group value={[entry, 30, 20]} />)

      expect(indicator(0)).toHaveAttribute('data-empty')
      expectShares(indicators(), [
        [0, 0],
        [0, 30],
        [30, 20],
      ])
      expect(item(0)).toHaveAttribute('aria-valuenow', '0')
      expect(item(0)).toHaveAttribute('aria-valuetext', percent(0))
      expect(total().textContent).toBe(percent(0.5))
      expect(root()).not.toHaveAttribute('data-overflow')
    })

    it('passes getAriaValueText the formatted value, the raw entry and the index', async () => {
      await render(
        <Group
          value={[Number.NaN, 30, -5]}
          rootProps={{
            getAriaValueText: (formatted: string, value: number, index: number) =>
              `${index}:${String(value)}:${formatted}`,
          }}
        />,
      )

      expect(item(0)).toHaveAttribute('aria-valuetext', `0:NaN:${percent(0)}`)
      expect(item(1)).toHaveAttribute('aria-valuetext', `1:30:${percent(0.3)}`)
      expect(item(2)).toHaveAttribute('aria-valuetext', `2:-5:${percent(0)}`)
    })

    it("passes ItemValue's children the formatted value and the raw entry", async () => {
      await render(
        <Group
          value={[-5, 30]}
          itemValueProps={{
            children: (formatted: string, value: number) => `${formatted}|${String(value)}`,
          }}
        />,
      )

      expect(itemValue(0).textContent).toBe(`${percent(0)}|-5`)
      expect(itemValue(1).textContent).toBe(`${percent(0.3)}|30`)
    })
  })

  describe('formatting', () => {
    it('formats the Items, the ItemValues and the total with format and locale', async () => {
      await render(<Formatted />)

      const formatter = new Intl.NumberFormat('de-DE', FORMATTED_OPTIONS)
      expect(item(0)).toHaveAttribute('aria-valuetext', formatter.format(20.5))
      expect(item(1)).toHaveAttribute('aria-valuetext', formatter.format(40))
      expect(itemValue(0).textContent).toBe(formatter.format(20.5))
      expect(total().textContent).toBe(formatter.format(70.5))
      expect(item(0)).toHaveAttribute('aria-valuenow', '20.5')
    })

    it('formats a percentage of max in the runtime default locale without format', async () => {
      await render(<Storage />)

      expect(itemValue(0).textContent).toBe(percent(20 / 256))
      expect(item(2)).toHaveAttribute('aria-valuetext', percent(10 / 256))
      expect(total().textContent).toBe(percent(70 / 256))
    })

    it('formats with locale and no format as a percentage in that locale', async () => {
      await render(<Storage rootProps={{ locale: 'de-DE' }} />)

      const formatter = new Intl.NumberFormat('de-DE', { style: 'percent' })
      expect(itemValue(1).textContent).toBe(formatter.format(40 / 256))
      expect(total().textContent).toBe(formatter.format(70 / 256))
    })

    it("passes the total Value's children the formatted total and the total", async () => {
      await render(
        <Storage
          valueProps={{
            children: (formatted: string, value: number) => `${formatted} (${value} of 256)`,
          }}
        />,
      )

      expect(total().textContent).toBe(`${percent(70 / 256)} (70 of 256)`)
    })

    it("passes the total Value's children a total that counts non-finite and negative entries as 0", async () => {
      await render(
        <Group
          value={[Number.NaN, 25, -5, 25]}
          valueProps={{ children: (_formatted: string, value: number) => String(value) }}
        />,
      )

      expect(total().textContent).toBe('50')
    })
  })

  describe('state', () => {
    it('passes each part its state in className', async () => {
      await render(
        <Overflow
          rootProps={{ className: (state: any) => `overflow-${state.overflow}` }}
          itemProps={{
            1: { className: (state: any) => `index-${state.index} overflow-${state.overflow}` },
          }}
          indicatorProps={{
            1: {
              className: (state: any) =>
                `index-${state.index} empty-${state.empty} overflow-${state.overflow}`,
            },
          }}
        />,
      )

      expect(root()).toHaveClass('overflow-true')
      expect(item(1)).toHaveClass('index-1', 'overflow-true')
      expect(indicator(1)).toHaveClass('index-1', 'empty-false', 'overflow-true')
    })

    it('passes an empty Indicator empty in its state', async () => {
      await render(
        <Group
          value={[0, 10]}
          indicatorProps={{
            0: { className: (state: any) => `empty-${state.empty} overflow-${state.overflow}` },
          }}
        />,
      )

      expect(indicator(0)).toHaveClass('empty-true', 'overflow-false')
    })
  })

  describe('empty and edge cases', () => {
    it('renders an empty value as the named group, an empty Track and a total of 0', async () => {
      await render(<Empty />)

      expect(screen.getByRole('group', { name: 'Storage' })).toBe(root())
      expect(track().children).toHaveLength(0)
      expect(screen.queryAllByRole('meter')).toHaveLength(0)
      expect(total().textContent).toBe(percent(0))
      expect(root()).not.toHaveAttribute('data-overflow')
    })

    it('draws every segment at 0 with max={0} and a total of 0', async () => {
      await render(<Group value={[0, 0]} rootProps={{ max: 0 }} />)

      expect(indicators().map(variables)).toEqual([
        { start: '0%', size: '0%' },
        { start: '0%', size: '0%' },
      ])
      expect(item(0)).toHaveAttribute('aria-valuemax', '0')
      expect(root()).not.toHaveAttribute('data-overflow')
    })

    it('scales to a positive total with max={0}', async () => {
      await render(<Group value={[1, 3]} rootProps={{ max: 0 }} />)

      expect(indicators().map(variables)).toEqual([
        { start: '0%', size: '25%' },
        { start: '25%', size: '75%' },
      ])
      expect(root()).toHaveAttribute('data-overflow')
      expect(item(1)).toHaveAttribute('aria-valuemax', '0')
      expect(item(1)).toHaveAttribute('aria-valuenow', '0')
    })
  })

  describe('server rendering', () => {
    it('renders the roles, the values and the indicator styles on the server', async () => {
      const { container } = await renderToString(<Storage />)

      const group = container.querySelector('[role="group"]') as HTMLElement
      expect(group).not.toBe(null)
      const meters = Array.from(container.querySelectorAll('[role="meter"]'))
      expect(meters.map((element) => element.getAttribute('aria-valuenow'))).toEqual([
        '20',
        '40',
        '10',
      ])
      const drawn = Array.from(
        container.querySelectorAll<HTMLElement>('[data-testid^="indicator-"]'),
      )
      expect(drawn.map(variables)).toEqual([
        { start: '0%', size: '7.8125%' },
        { start: '7.8125%', size: '15.625%' },
        { start: '23.4375%', size: '3.90625%' },
      ])
      expect(drawn[1].style.width).toBe('15.625%')
    })

    it('formats with en-US until hydrated, then with the runtime locale', async () => {
      // Options no other test here formats with; see `mockRuntimeLocale`.
      const format = { maximumFractionDigits: 3 }
      mockRuntimeLocale('de-DE')

      const { hydrate } = await renderToString(
        <Group value={[1234.5, 10]} rootProps={{ max: 2000, format }} />,
      )
      expect(screen.getAllByRole('meter')[0].getAttribute('aria-valuetext')).toBe(
        (1234.5).toLocaleString('en-US', format),
      )
      expect(screen.getByTestId('value').textContent).toBe((1244.5).toLocaleString('en-US', format))

      await hydrate()
      expect(screen.getAllByRole('meter')[0].getAttribute('aria-valuetext')).toBe(
        (1234.5).toLocaleString('de-DE', format),
      )
      expect(screen.getByTestId('value').textContent).toBe((1244.5).toLocaleString('de-DE', format))
    })
  })
})
