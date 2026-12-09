import { describe, expect, it, vi } from 'vitest'
import { h } from 'vue'
import { Meter } from '../../src/meter'
import { describeConformance } from './describeConformance'
import { isJSDOM, render, screen } from './helpers'

function parts(props: Record<string, unknown>) {
  return h(Meter.Root, props, () => [
    h(Meter.Label, { 'data-testid': 'label' }, () => 'Storage'),
    h(Meter.Value, { 'data-testid': 'value' }),
    h(Meter.Track, null, () => h(Meter.Indicator, { 'data-testid': 'indicator' })),
  ])
}

describe('<Meter />', () => {
  describe('<Meter.Root />', () => {
    describeConformance(
      (props) => h(Meter.Root, { value: 50, ...props }),
      () => ({ refInstanceof: window.HTMLDivElement }),
    )

    it('sets the aria attributes and labels the meter', async () => {
      await render(() => parts({ value: 30 }))
      const meter = screen.getByRole('meter')
      expect(meter).toHaveAttribute('aria-valuenow', '30')
      expect(meter).toHaveAttribute('aria-valuemin', '0')
      expect(meter).toHaveAttribute('aria-valuemax', '100')
      expect(meter).toHaveAttribute(
        'aria-valuetext',
        (0.3).toLocaleString(undefined, { style: 'percent' }),
      )
      expect(meter.getAttribute('aria-labelledby')).toBe(
        screen.getByTestId('label').getAttribute('id'),
      )
      expect(screen.getByTestId('label')).toHaveAttribute('role', 'presentation')
    })

    it('appends the hidden presentation text that makes NVDA read the label', async () => {
      await render(() => h(Meter.Root, { value: 30 }))
      const hidden = screen.getByRole('meter').lastElementChild!
      expect(hidden).toHaveAttribute('role', 'presentation')
      expect(hidden.textContent).toBe('x')
    })

    it('updates when the value changes and clamps to the range', async () => {
      const { setProps } = await render(
        (props: { value: number }) => parts({ min: 10, max: 20, ...props }),
        { value: 15 },
      )
      const meter = screen.getByRole('meter')
      expect(screen.getByTestId('indicator').style.width).toBe('50%')

      await setProps({ value: 77 })
      expect(meter).toHaveAttribute('aria-valuenow', '20')
      expect(screen.getByTestId('indicator').style.width).toBe('100%')

      await setProps({ value: 0 })
      expect(meter).toHaveAttribute('aria-valuenow', '10')
      expect(screen.getByTestId('indicator').style.width).toBe('0%')
    })

    it('passes the clamped formatted value and the raw value to getAriaValueText', async () => {
      const format = { style: 'currency', currency: 'USD' } as const
      const getAriaValueText = vi.fn(
        (formatted: string, raw: number) => `${formatted} (raw: ${raw})`,
      )
      await render(() => parts({ min: 20, max: 40, value: 50, format, getAriaValueText }))
      const expected = new Intl.NumberFormat(undefined, format).format(40)
      expect(getAriaValueText).toHaveBeenLastCalledWith(expected, 50)
      expect(screen.getByRole('meter')).toHaveAttribute('aria-valuetext', `${expected} (raw: 50)`)
    })

    it('throws outside a root', async () => {
      const error = vi.spyOn(console, 'error').mockImplementation(() => {})
      await expect(render(() => h(Meter.Indicator))).rejects.toThrow(
        'Base UI: MeterRootContext is missing. Meter parts must be placed within <Meter.Root>.',
      )
      error.mockRestore()
    })
  })

  describe('<Meter.Value />', () => {
    it('calls the slot with the formatted value and the value', async () => {
      const slot = vi.fn((_formatted: string, _value: number) => 'custom')
      await render(() =>
        h(Meter.Root, { value: 30 }, () => h(Meter.Value, { 'data-testid': 'value' }, slot)),
      )
      expect(slot.mock.lastCall?.[0]).toBe((0.3).toLocaleString(undefined, { style: 'percent' }))
      expect(slot.mock.lastCall?.[1]).toBe(30)
      expect(screen.getByTestId('value').textContent).toBe('custom')
      expect(screen.getByTestId('value')).toHaveAttribute('aria-hidden', 'true')
    })
  })

  describe.skipIf(isJSDOM)('<Meter.Indicator /> internal styles', () => {
    it('sets positioning styles', async () => {
      await render(() =>
        h(Meter.Root, { value: 33, style: { width: '100px' } }, () =>
          h(Meter.Track, null, () => h(Meter.Indicator, { 'data-testid': 'indicator' })),
        ),
      )
      const style = window.getComputedStyle(screen.getByTestId('indicator'))
      expect(style.insetInlineStart).toBe('0px')
      expect(style.width).toBe('33px')
    })

    it('sets zero width when value is 0', async () => {
      await render(() =>
        h(Meter.Root, { value: 0, style: { width: '100px' } }, () =>
          h(Meter.Track, null, () => h(Meter.Indicator, { 'data-testid': 'indicator' })),
        ),
      )
      const style = window.getComputedStyle(screen.getByTestId('indicator'))
      expect(style.insetInlineStart).toBe('0px')
      expect(style.width).toBe('0px')
    })
  })
})
