import { createSignal, flush, Show } from 'solid-js'
import { render } from '@solidjs/testing-library'
import { vi } from 'vitest'
import { Meter } from '../src/meter'

const percent = (value: number, locale?: string) =>
  new Intl.NumberFormat(locale, { style: 'percent' }).format(value)
const byId = (container: Element, id: string) =>
  container.querySelector(`[data-testid="${id}"]`) as HTMLElement
const meter = (container: Element) => container.querySelector('[role="meter"]') as HTMLElement

async function settle() {
  flush()
  await new Promise((resolve) => setTimeout(resolve, 0))
  flush()
}

function Gauge(props: Partial<Meter.Root.Props> & { value: number }) {
  return (
    <Meter.Root {...props}>
      <Meter.Label data-testid="label">Storage</Meter.Label>
      <Meter.Value data-testid="value" />
      <Meter.Track data-testid="track">
        <Meter.Indicator data-testid="indicator" />
      </Meter.Track>
    </Meter.Root>
  )
}

describe('Meter: the idioms of the Meter before the primitive', () => {
  it('follows a controlled value in the ARIA attributes, the text and the indicator', () => {
    const [value, setValue] = createSignal(30)
    const { container } = render(() => <Gauge value={value()} />)
    flush()
    expect(meter(container).getAttribute('aria-valuenow')).toBe('30')
    expect(meter(container).getAttribute('aria-valuemin')).toBe('0')
    expect(meter(container).getAttribute('aria-valuemax')).toBe('100')
    expect(meter(container).getAttribute('aria-valuetext')).toBe(percent(0.3))
    expect(byId(container, 'value').textContent).toBe(percent(0.3))
    expect(byId(container, 'indicator').style.width).toBe('30%')
    setValue(75)
    flush()
    expect(meter(container).getAttribute('aria-valuenow')).toBe('75')
    expect(byId(container, 'value').textContent).toBe(percent(0.75))
    expect(byId(container, 'indicator').style.width).toBe('75%')
  })

  it('clamps to `min` and `max` and normalizes the percentage over the range', () => {
    const [value, setValue] = createSignal(30)
    const { container } = render(() => <Gauge value={value()} min={20} max={40} />)
    flush()
    expect(byId(container, 'indicator').style.width).toBe('50%')
    expect(byId(container, 'value').textContent).toBe(percent(0.5))
    setValue(50)
    flush()
    expect(meter(container).getAttribute('aria-valuenow')).toBe('40')
    setValue(Number.NaN)
    flush()
    expect(meter(container).getAttribute('aria-valuenow')).toBe('20')
  })

  it('formats with `format` and `locale`, and follows a change of either', () => {
    const usd = { style: 'currency', currency: 'USD' } as const
    const [locale, setLocale] = createSignal('de-DE')
    const [format, setFormat] = createSignal<Intl.NumberFormatOptions | undefined>(usd)
    const { container } = render(() => <Gauge value={30} format={format()} locale={locale()} />)
    flush()
    const text = new Intl.NumberFormat('de-DE', usd).format(30)
    expect(byId(container, 'value').textContent).toBe(text)
    expect(meter(container).getAttribute('aria-valuetext')).toBe(text)
    setLocale('en-US')
    flush()
    expect(byId(container, 'value').textContent).toBe(
      new Intl.NumberFormat('en-US', usd).format(30),
    )
    setFormat(undefined)
    flush()
    expect(byId(container, 'value').textContent).toBe(percent(0.3, 'en-US'))
  })

  it('calls `getAriaValueText` with the formatted and the raw value, and an author value wins', () => {
    const getAriaValueText = vi.fn(
      (formatted: string, value: number) => `${formatted} used:${value}`,
    )
    const { container } = render(() => <Gauge value={30} getAriaValueText={getAriaValueText} />)
    flush()
    expect(getAriaValueText).toHaveBeenLastCalledWith(percent(0.3), 30)
    expect(meter(container).getAttribute('aria-valuetext')).toBe(`${percent(0.3)} used:30`)
    const own = render(() => (
      <Gauge value={30} getAriaValueText={getAriaValueText} aria-valuetext="custom" />
    ))
    flush()
    expect(meter(own.container).getAttribute('aria-valuetext')).toBe('custom')
  })

  it('passes the Value children function the formatted and the raw value', () => {
    const children = vi.fn((formatted: string, value: number) => <b>{`${formatted}:${value}`}</b>)
    const [value, setValue] = createSignal(30)
    const { container } = render(() => (
      <Meter.Root value={value()}>
        <Meter.Value data-testid="value">{children}</Meter.Value>
      </Meter.Root>
    ))
    flush()
    expect(byId(container, 'value').innerHTML).toBe(`<b>${percent(0.3)}:30</b>`)
    expect(byId(container, 'value').getAttribute('aria-hidden')).toBe('true')
    setValue(60)
    flush()
    expect(byId(container, 'value').innerHTML).toBe(`<b>${percent(0.6)}:60</b>`)
  })

  it("names the root by the Label's id, the author's id winning, and drops it with the Label", async () => {
    const [id, setId] = createSignal<string | undefined>()
    const [shown, setShown] = createSignal(true)
    const { container } = render(() => (
      <Meter.Root value={30}>
        <Show when={shown()}>
          <Meter.Label id={id()} data-testid="label">
            Storage
          </Meter.Label>
        </Show>
      </Meter.Root>
    ))
    flush()
    const label = byId(container, 'label')
    expect(label.getAttribute('role')).toBe('presentation')
    expect(label.id).not.toBe('')
    expect(meter(container).getAttribute('aria-labelledby')).toBe(label.id)
    setId('mine')
    await settle()
    expect(byId(container, 'label').id).toBe('mine')
    expect(meter(container).getAttribute('aria-labelledby')).toBe('mine')
    setShown(false)
    await settle()
    expect(meter(container).getAttribute('aria-labelledby')).toBe(null)
  })

  it('passes no state to `render` and `className` functions, which see `{}`', () => {
    const seen: unknown[] = []
    const className = (state: Meter.Root.State) => {
      seen.push(state)
      return 'part'
    }
    const { container } = render(() => (
      <Meter.Root value={30} className={className}>
        <Meter.Track
          render={(props, state) => <section {...props} data-state={JSON.stringify(state)} />}
          data-testid="track"
        >
          <Meter.Indicator className={className} data-testid="indicator" />
        </Meter.Track>
      </Meter.Root>
    ))
    flush()
    expect(meter(container).className).toBe('part')
    expect(byId(container, 'indicator').className).toBe('part')
    expect(byId(container, 'track').tagName).toBe('SECTION')
    expect(byId(container, 'track').getAttribute('data-state')).toBe('{}')
    expect(seen.every((state) => JSON.stringify(state) === '{}')).toBe(true)
  })

  it('takes a `class` string and a style object on the Root', () => {
    const { container } = render(() => (
      <Meter.Root value={30} class="gauge" style={{ 'background-color': 'red' }} />
    ))
    flush()
    expect(meter(container).className).toBe('gauge')
    expect(meter(container).style.backgroundColor).toBe('red')
  })

  it('gives each part to an object ref and a callback ref', () => {
    const root: { current: HTMLElement | null } = { current: null }
    const label: { current: HTMLElement | null } = { current: null }
    const track: { current: HTMLElement | null } = { current: null }
    const indicator = vi.fn()
    const value = vi.fn()
    render(() => (
      <Meter.Root value={30} ref={root}>
        <Meter.Label ref={label} />
        <Meter.Value ref={value} />
        <Meter.Track ref={track}>
          <Meter.Indicator ref={indicator} />
        </Meter.Track>
      </Meter.Root>
    ))
    flush()
    expect(root.current?.getAttribute('role')).toBe('meter')
    expect(label.current?.tagName).toBe('SPAN')
    expect(value.mock.calls[0][0].tagName).toBe('SPAN')
    expect(track.current?.tagName).toBe('DIV')
    expect(indicator.mock.calls[0][0].tagName).toBe('DIV')
  })

  it('ends the Root with the hidden "x"', () => {
    const { container } = render(() => <Gauge value={30} />)
    flush()
    const last = meter(container).lastElementChild as HTMLElement
    expect(last.getAttribute('role')).toBe('presentation')
    expect(last.textContent).toBe('x')
  })

  it('throws outside a Root', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    expect(() => render(() => <Meter.Value />)).toThrow(
      'Base UI: MeterRootContext is missing. Meter parts must be placed within <Meter.Root>.',
    )
    error.mockRestore()
  })
})
