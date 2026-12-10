import { describe, expect, it, vi } from 'vitest'
import { h } from 'vue'
import { Progress, ProgressRootDataAttributes } from '../../src/progress'
import { describeConformance } from './describeConformance'
import { isJSDOM, render, screen } from './helpers'

function formatPercent(value: number) {
  return value.toLocaleString(undefined, { style: 'percent' })
}

function parts(props: Record<string, unknown>) {
  return h(Progress.Root, props, () => [
    h(Progress.Label, { 'data-testid': 'label' }, () => 'Upload progress'),
    h(Progress.Value, { 'data-testid': 'value' }),
    h(Progress.Track, { 'data-testid': 'track' }, () =>
      h(Progress.Indicator, { 'data-testid': 'indicator' }),
    ),
  ])
}

describe('<Progress />', () => {
  describe('<Progress.Root />', () => {
    describeConformance(
      (props) => h(Progress.Root, { value: 50, ...props }),
      () => ({ refInstanceof: window.HTMLDivElement }),
    )

    it('renders the hidden presentation text with pixel sizes', async () => {
      await render(() => parts({ value: 30 }))
      const span = screen.getByText('x')
      expect(span).toHaveStyle({ height: '1px', width: '1px', top: '-1px' })
    })

    it('sets the aria attributes and labels the bar', async () => {
      await render(() => parts({ value: 30 }))
      const progressbar = screen.getByRole('progressbar')
      expect(progressbar).toHaveAttribute('aria-valuenow', '30')
      expect(progressbar).toHaveAttribute('aria-valuemin', '0')
      expect(progressbar).toHaveAttribute('aria-valuemax', '100')
      expect(progressbar).toHaveAttribute('aria-valuetext', formatPercent(0.3))
      expect(progressbar.getAttribute('aria-labelledby')).toBe(
        screen.getByText('Upload progress').getAttribute('id'),
      )
    })

    it('appends the hidden presentation text that makes NVDA read the label', async () => {
      await render(() => h(Progress.Root, { value: 30 }))
      const hidden = screen.getByRole('progressbar').lastElementChild!
      expect(hidden.tagName).toBe('SPAN')
      expect(hidden).toHaveAttribute('role', 'presentation')
      expect(hidden.textContent).toBe('x')
    })

    it('keeps every part in step through the status cycle', async () => {
      const { setProps } = await render((props: { value: number | null }) => parts(props), {
        value: null,
      })
      const progressbar = screen.getByRole('progressbar')
      const all = [
        progressbar,
        screen.getByTestId('label'),
        screen.getByTestId('value'),
        screen.getByTestId('track'),
        screen.getByTestId('indicator'),
      ]
      const check = (name: keyof typeof ProgressRootDataAttributes) => {
        for (const part of all) {
          for (const [key, attribute] of Object.entries(ProgressRootDataAttributes)) {
            if (key === name) {
              expect(part).toHaveAttribute(attribute)
            } else {
              expect(part).not.toHaveAttribute(attribute)
            }
          }
        }
      }

      check('indeterminate')
      expect(progressbar).not.toHaveAttribute('aria-valuenow')
      expect(progressbar).toHaveAttribute('aria-valuetext', 'indeterminate progress')
      expect(screen.getByTestId('value')).toBeEmptyDOMElement()
      expect(screen.getByTestId('indicator').style.width).toBe('')

      await setProps({ value: 50 })
      check('progressing')
      expect(progressbar).toHaveAttribute('aria-valuenow', '50')
      expect(screen.getByTestId('value').textContent).toBe(formatPercent(0.5))
      expect(screen.getByTestId('indicator').style.width).toBe('50%')

      await setProps({ value: 100 })
      check('complete')
      expect(screen.getByTestId('indicator').style.width).toBe('100%')

      await setProps({ value: null })
      check('indeterminate')
    })

    it('clamps the value and normalizes within a custom range', async () => {
      await render(() => parts({ min: 20, max: 40, value: 50 }))
      const progressbar = screen.getByRole('progressbar')
      expect(progressbar).toHaveAttribute('aria-valuenow', '40')
      expect(progressbar).toHaveAttribute('aria-valuemin', '20')
      expect(progressbar).toHaveAttribute('aria-valuetext', formatPercent(1))
      expect(progressbar).toHaveAttribute('data-complete')
      expect(screen.getByTestId('indicator').style.width).toBe('100%')
    })

    it.each([Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY])(
      'keeps non-finite value %s indeterminate',
      async (value) => {
        await render(() => parts({ value }))
        const progressbar = screen.getByRole('progressbar')
        expect(progressbar).toHaveAttribute('data-indeterminate')
        expect(progressbar).not.toHaveAttribute('aria-valuenow')
        expect(screen.getByTestId('value')).toBeEmptyDOMElement()
      },
    )

    it('passes the clamped formatted value and the raw value to getAriaValueText', async () => {
      const format = { style: 'currency', currency: 'USD' } as const
      const getAriaValueText = vi.fn(
        (formatted: string, raw: number | null) => `${formatted} (raw: ${raw})`,
      )
      await render(() => parts({ min: 20, max: 40, value: 50, format, getAriaValueText }))
      const expected = new Intl.NumberFormat(undefined, format).format(40)
      expect(getAriaValueText).toHaveBeenLastCalledWith(expected, 50)
      expect(screen.getByRole('progressbar')).toHaveAttribute(
        'aria-valuetext',
        `${expected} (raw: 50)`,
      )
    })

    it('lets an aria-valuetext attribute win over the computed one', async () => {
      await render(() => h(Progress.Root, { value: 30, 'aria-valuetext': 'custom' }))
      expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuetext', 'custom')
    })

    it('formats with the locale prop', async () => {
      await render(() => parts({ value: 1234.5, max: 2000, format: {}, locale: 'de-DE' }))
      expect(screen.getByTestId('value').textContent).toBe((1234.5).toLocaleString('de-DE'))
    })

    it('throws outside a root', async () => {
      const error = vi.spyOn(console, 'error').mockImplementation(() => {})
      await expect(render(() => h(Progress.Track))).rejects.toThrow(
        'Base UI: ProgressRootContext is missing. Progress parts must be placed within <Progress.Root>.',
      )
      error.mockRestore()
    })
  })

  describe('<Progress.Value />', () => {
    it('calls the slot with the formatted value and the value', async () => {
      const format = { style: 'currency', currency: 'USD' } as const
      const slot = vi.fn((_formatted: string | null, _value: number | null) => 'custom')
      await render(() =>
        h(Progress.Root, { value: 30, format }, () =>
          h(Progress.Value, { 'data-testid': 'value' }, slot),
        ),
      )
      expect(slot.mock.lastCall?.[0]).toBe(new Intl.NumberFormat(undefined, format).format(30))
      expect(slot.mock.lastCall?.[1]).toBe(30)
      expect(screen.getByTestId('value').textContent).toBe('custom')
      expect(screen.getByTestId('value')).toHaveAttribute('aria-hidden', 'true')
    })

    it.each([null, Number.NaN])('passes "indeterminate" to the slot for %s', async (value) => {
      const slot = vi.fn((_formatted: string | null, _value: number | null) => 'x')
      await render(() => h(Progress.Root, { value }, () => h(Progress.Value, null, slot)))
      expect(slot.mock.lastCall?.[0]).toBe('indeterminate')
      expect(slot.mock.lastCall?.[1]).toBe(value)
    })
  })

  describe.skipIf(isJSDOM)('<Progress.Indicator /> internal styles', () => {
    it('determinate', async () => {
      await render(() =>
        h(Progress.Root, { value: 33 }, () =>
          h(Progress.Track, null, () =>
            h(Progress.Indicator, { 'data-testid': 'indicator', render: h('span') }),
          ),
        ),
      )
      const indicator = screen.getByTestId('indicator')
      expect(window.getComputedStyle(indicator).insetInlineStart).toBe('0px')
      expect(indicator.style.width).toBe('33%')
    })

    it('sets zero width when value is 0', async () => {
      await render(() =>
        h(Progress.Root, { value: 0 }, () =>
          h(Progress.Track, null, () => h(Progress.Indicator, { 'data-testid': 'indicator' })),
        ),
      )
      const style = window.getComputedStyle(screen.getByTestId('indicator'))
      expect(style.insetInlineStart).toBe('0px')
      expect(style.width).toBe('0px')
    })

    it('indeterminate sets no inline style', async () => {
      await render(() =>
        h(Progress.Root, { value: null }, () =>
          h(Progress.Track, null, () => h(Progress.Indicator, { 'data-testid': 'indicator' })),
        ),
      )
      expect(screen.getByTestId('indicator').getAttribute('style') ?? '').toBe('')
    })
  })
})
