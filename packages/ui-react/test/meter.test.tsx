import * as React from 'react'
import { act } from 'react'
import { createRoot, hydrateRoot } from 'react-dom/client'
import { renderToString } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { Meter } from '../src/meter'

;(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true

const cleanups: (() => void)[] = []
afterEach(() => {
  for (const cleanup of cleanups.splice(0)) cleanup()
})

async function render(element: React.ReactElement) {
  const container = document.createElement('div')
  document.body.append(container)
  const root = createRoot(container)
  await act(async () => root.render(element))
  cleanups.push(() => {
    act(() => root.unmount())
    container.remove()
  })
  return {
    container,
    rerender: (next: React.ReactElement) => act(async () => root.render(next)),
  }
}

const percent = (value: number, locale?: string) =>
  new Intl.NumberFormat(locale, { style: 'percent' }).format(value)
const byId = (container: Element, id: string) =>
  container.querySelector(`[data-testid="${id}"]`) as HTMLElement
const meter = (container: Element) => container.querySelector('[role="meter"]') as HTMLElement

function Gauge(props: Meter.Root.Props) {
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
  it('follows a controlled value in the ARIA attributes, the text and the indicator', async () => {
    const { container, rerender } = await render(<Gauge value={30} />)
    expect(meter(container).getAttribute('aria-valuenow')).toBe('30')
    expect(meter(container).getAttribute('aria-valuemin')).toBe('0')
    expect(meter(container).getAttribute('aria-valuemax')).toBe('100')
    expect(meter(container).getAttribute('aria-valuetext')).toBe(percent(0.3))
    expect(byId(container, 'value').textContent).toBe(percent(0.3))
    expect(byId(container, 'indicator').style.width).toBe('30%')
    await rerender(<Gauge value={75} />)
    expect(meter(container).getAttribute('aria-valuenow')).toBe('75')
    expect(byId(container, 'value').textContent).toBe(percent(0.75))
    expect(byId(container, 'indicator').style.width).toBe('75%')
  })

  it('clamps to `min` and `max`, counts NaN as `min`, and writes no data attribute but data-slot', async () => {
    const { container, rerender } = await render(<Gauge value={50} min={20} max={40} />)
    expect(meter(container).getAttribute('aria-valuenow')).toBe('40')
    expect(byId(container, 'indicator').style.width).toBe('100%')
    await rerender(<Gauge value={Number.NaN} min={20} max={40} />)
    expect(meter(container).getAttribute('aria-valuenow')).toBe('20')
    expect(byId(container, 'indicator').style.width).toBe('0%')
    const names = [meter(container), byId(container, 'track')].flatMap((el) =>
      el.getAttributeNames().filter((name) => name.startsWith('data-') && name !== 'data-testid'),
    )
    expect(names).toEqual(['data-slot', 'data-slot'])
  })

  it('formats with `format` and `locale`, and follows a change of either', async () => {
    const usd = { style: 'currency', currency: 'USD' } as const
    const { container, rerender } = await render(<Gauge value={30} format={usd} locale="de-DE" />)
    const text = new Intl.NumberFormat('de-DE', usd).format(30)
    expect(byId(container, 'value').textContent).toBe(text)
    expect(meter(container).getAttribute('aria-valuetext')).toBe(text)
    await rerender(<Gauge value={30} locale="en-US" />)
    expect(byId(container, 'value').textContent).toBe(percent(0.3, 'en-US'))
  })

  it('calls `getAriaValueText` with the formatted and the raw value, and an author value wins', async () => {
    const getAriaValueText = vi.fn((formatted: string, value: number) => `${formatted} of ${value}`)
    const { container, rerender } = await render(
      <Gauge value={130} getAriaValueText={getAriaValueText} />,
    )
    expect(getAriaValueText).toHaveBeenLastCalledWith(percent(1), 130)
    expect(meter(container).getAttribute('aria-valuetext')).toBe(`${percent(1)} of 130`)
    await rerender(<Gauge value={30} aria-valuetext="custom" />)
    expect(meter(container).getAttribute('aria-valuetext')).toBe('custom')
  })

  it('passes the Value children function the formatted and the raw value', async () => {
    const children = vi.fn((formatted: string, value: number) => <b>{`${formatted}:${value}`}</b>)
    const { container, rerender } = await render(
      <Meter.Root value={30}>
        <Meter.Value data-testid="value">{children}</Meter.Value>
      </Meter.Root>,
    )
    expect(byId(container, 'value').innerHTML).toBe(`<b>${percent(0.3)}:30</b>`)
    expect(byId(container, 'value').getAttribute('aria-hidden')).toBe('true')
    await rerender(
      <Meter.Root value={60}>
        <Meter.Value data-testid="value">{children}</Meter.Value>
      </Meter.Root>,
    )
    expect(children).toHaveBeenLastCalledWith(percent(0.6), 60)
  })

  it("names the root by the Label's id, the author's id winning, and drops it with the Label", async () => {
    const { container, rerender } = await render(<Gauge value={30} />)
    const label = byId(container, 'label')
    expect(label.getAttribute('role')).toBe('presentation')
    expect(label.id).not.toBe('')
    expect(meter(container).getAttribute('aria-labelledby')).toBe(label.id)
    await rerender(
      <Meter.Root value={30}>
        <Meter.Label id="mine">Storage</Meter.Label>
      </Meter.Root>,
    )
    expect(meter(container).getAttribute('aria-labelledby')).toBe('mine')
    await rerender(<Meter.Root value={30} />)
    expect(meter(container).getAttribute('aria-labelledby')).toBe(null)
  })

  it('passes the state to `render`, `className` and `style` functions of each part', async () => {
    const seen: unknown[] = []
    const className = (state: Meter.Root.State) => {
      seen.push(state)
      return 'part'
    }
    const { container } = await render(
      <Meter.Root value={40} className={className} style={() => ({ opacity: 0.5 })}>
        <Meter.Label className={className} data-testid="label" />
        <Meter.Value className={className} data-testid="value" />
        <Meter.Track render={(props) => <section {...props} />} data-testid="track">
          <Meter.Indicator className={className} style={{ opacity: 1 }} data-testid="indicator" />
        </Meter.Track>
      </Meter.Root>,
    )
    expect(meter(container).className).toBe('part')
    expect(meter(container).style.opacity).toBe('0.5')
    for (const part of ['label', 'value', 'indicator']) {
      expect(byId(container, part).className).toBe('part')
    }
    expect(byId(container, 'track').tagName).toBe('SECTION')
    expect(byId(container, 'indicator').style.width).toBe('40%')
    expect(byId(container, 'indicator').style.opacity).toBe('1')
    expect(seen.every((state) => JSON.stringify(state) === '{}')).toBe(true)
  })

  it('sets object and callback refs on each part', async () => {
    const refs = Array.from({ length: 5 }, () => React.createRef<HTMLElement>())
    const called: (HTMLElement | null)[] = []
    await render(
      <Meter.Root value={30} ref={refs[0] as React.Ref<HTMLDivElement>}>
        <Meter.Label ref={refs[1] as React.Ref<HTMLSpanElement>} />
        <Meter.Value ref={(el: HTMLElement | null) => called.push(el)} />
        <Meter.Track ref={refs[3] as React.Ref<HTMLDivElement>}>
          <Meter.Indicator ref={refs[4] as React.Ref<HTMLDivElement>} />
        </Meter.Track>
      </Meter.Root>,
    )
    expect(refs[0].current?.getAttribute('role')).toBe('meter')
    expect(refs[1].current?.tagName).toBe('SPAN')
    expect(called[0]?.tagName).toBe('SPAN')
    expect(refs[3].current?.tagName).toBe('DIV')
    expect(refs[4].current?.tagName).toBe('DIV')
  })

  it('renders en-US on the server with no aria-labelledby and the hidden "x", and hydrates with no warning', async () => {
    const element = <Gauge value={1234.5} max={2000} format={{ maximumFractionDigits: 1 }} />
    const html = renderToString(element)
    const expected = (1234.5).toLocaleString('en-US', { maximumFractionDigits: 1 })
    expect(html).not.toContain('aria-labelledby')
    expect(html).toContain(`aria-valuetext="${expected}"`)
    expect(html).toContain(`>${expected}</span>`)
    expect(html).toContain('style="inset-inline-start:0;height:inherit;width:61.725%"')
    expect(html).toMatch(/<span role="presentation" style="[^"]+">x<\/span><\/div>$/)
    const container = document.createElement('div')
    container.innerHTML = html
    document.body.append(container)
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    let root: ReturnType<typeof hydrateRoot> | undefined
    await act(async () => {
      root = hydrateRoot(container, element)
    })
    expect(error).not.toHaveBeenCalled()
    expect(warn).not.toHaveBeenCalled()
    error.mockRestore()
    warn.mockRestore()
    expect(meter(container).getAttribute('aria-labelledby')).toBe(byId(container, 'label').id)
    act(() => root!.unmount())
    container.remove()
  })

  it('throws outside a Root', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    await expect(render(<Meter.Value />)).rejects.toThrow(
      'Base UI: MeterRootContext is missing. Meter parts must be placed within <Meter.Root>.',
    )
    error.mockRestore()
  })
})
