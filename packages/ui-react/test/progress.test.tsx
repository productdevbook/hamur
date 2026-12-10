import * as React from 'react'
import { act } from 'react'
import { createRoot, hydrateRoot } from 'react-dom/client'
import { renderToString } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { Progress } from '../src/progress'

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
const bar = (container: Element) => container.querySelector('[role="progressbar"]') as HTMLElement

function Bar(props: Progress.Root.Props) {
  return (
    <Progress.Root {...props}>
      <Progress.Label data-testid="label">Upload</Progress.Label>
      <Progress.Value data-testid="value" />
      <Progress.Track data-testid="track">
        <Progress.Indicator data-testid="indicator" />
      </Progress.Track>
    </Progress.Root>
  )
}

const PARTS = ['label', 'value', 'track', 'indicator']
const style = (state: Progress.Root.State) => ({ opacity: state.status === 'complete' ? 1 : 0.5 })

describe('Progress: the idioms of the Progress before the primitive', () => {
  it('follows a controlled value through every status on every part', async () => {
    const { container, rerender } = await render(<Bar value={null} />)
    const status = (name: string) =>
      [bar(container), ...PARTS.map((part) => byId(container, part))].every((el) =>
        el.hasAttribute(`data-${name}`),
      )
    expect(status('indeterminate')).toBe(true)
    expect(bar(container).getAttribute('aria-valuenow')).toBe(null)
    expect(bar(container).getAttribute('aria-valuetext')).toBe('indeterminate progress')
    expect(byId(container, 'value').textContent).toBe('')
    expect(byId(container, 'indicator').getAttribute('style')).toBe(null)
    await rerender(<Bar value={40} />)
    expect(status('progressing')).toBe(true)
    expect(status('indeterminate')).toBe(false)
    expect(bar(container).getAttribute('aria-valuenow')).toBe('40')
    expect(byId(container, 'value').textContent).toBe(percent(0.4))
    expect(byId(container, 'indicator').style.width).toBe('40%')
    await rerender(<Bar value={100} />)
    expect(status('complete')).toBe(true)
    expect(status('progressing')).toBe(false)
  })

  it('clamps to `min` and `max` and normalizes the percentage over the range', async () => {
    const { container, rerender } = await render(<Bar value={30} min={20} max={40} />)
    expect(bar(container).getAttribute('aria-valuemin')).toBe('20')
    expect(bar(container).getAttribute('aria-valuemax')).toBe('40')
    expect(byId(container, 'indicator').style.width).toBe('50%')
    expect(byId(container, 'value').textContent).toBe(percent(0.5))
    await rerender(<Bar value={50} min={20} max={40} />)
    expect(bar(container).getAttribute('aria-valuenow')).toBe('40')
    expect(bar(container).hasAttribute('data-complete')).toBe(true)
  })

  it('formats with `format` and `locale`, and follows a change of either', async () => {
    const usd = { style: 'currency', currency: 'USD' } as const
    const { container, rerender } = await render(<Bar value={30} format={usd} locale="de-DE" />)
    const text = new Intl.NumberFormat('de-DE', usd).format(30)
    expect(byId(container, 'value').textContent).toBe(text)
    expect(bar(container).getAttribute('aria-valuetext')).toBe(text)
    await rerender(<Bar value={30} format={usd} locale="en-US" />)
    expect(byId(container, 'value').textContent).toBe(
      new Intl.NumberFormat('en-US', usd).format(30),
    )
    await rerender(<Bar value={30} locale="en-US" />)
    expect(byId(container, 'value').textContent).toBe(percent(0.3, 'en-US'))
  })

  it('calls `getAriaValueText` with the formatted and the raw value, and an author value wins', async () => {
    const getAriaValueText = vi.fn((formatted: string, value: number | null) =>
      value == null ? 'waiting' : `${formatted} done`,
    )
    const { container, rerender } = await render(
      <Bar value={30} getAriaValueText={getAriaValueText} />,
    )
    expect(getAriaValueText).toHaveBeenLastCalledWith(percent(0.3), 30)
    expect(bar(container).getAttribute('aria-valuetext')).toBe(`${percent(0.3)} done`)
    await rerender(<Bar value={null} getAriaValueText={getAriaValueText} />)
    expect(getAriaValueText).toHaveBeenLastCalledWith('', null)
    expect(bar(container).getAttribute('aria-valuetext')).toBe('waiting')
    await rerender(<Bar value={30} aria-valuetext="custom" />)
    expect(bar(container).getAttribute('aria-valuetext')).toBe('custom')
  })

  it('passes the Value children function the formatted and the raw value', async () => {
    const children = vi.fn((formatted: string | null, value: number | null) => (
      <b>{`${formatted}:${value}`}</b>
    ))
    const { container, rerender } = await render(
      <Progress.Root value={30}>
        <Progress.Value data-testid="value">{children}</Progress.Value>
      </Progress.Root>,
    )
    expect(byId(container, 'value').innerHTML).toBe(`<b>${percent(0.3)}:30</b>`)
    expect(byId(container, 'value').getAttribute('aria-hidden')).toBe('true')
    await rerender(
      <Progress.Root value={null}>
        <Progress.Value data-testid="value">{children}</Progress.Value>
      </Progress.Root>,
    )
    expect(children).toHaveBeenLastCalledWith('indeterminate', null)
  })

  it("names the root by the Label's id, the author's id winning, and drops it with the Label", async () => {
    const { container, rerender } = await render(<Bar value={30} />)
    const label = byId(container, 'label')
    expect(label.getAttribute('role')).toBe('presentation')
    expect(label.id).not.toBe('')
    expect(bar(container).getAttribute('aria-labelledby')).toBe(label.id)
    await rerender(
      <Progress.Root value={30}>
        <Progress.Label id="mine">Upload</Progress.Label>
      </Progress.Root>,
    )
    expect(bar(container).getAttribute('aria-labelledby')).toBe('mine')
    await rerender(<Progress.Root value={30} />)
    expect(bar(container).getAttribute('aria-labelledby')).toBe(null)
  })

  it('passes the state to `render`, `className` and `style` functions of each part', async () => {
    const seen: unknown[] = []
    const className = (state: Progress.Root.State) => {
      seen.push(state)
      return `is-${state.status}`
    }
    const { container } = await render(
      <Progress.Root value={100} className={className} style={style}>
        <Progress.Label className={className} data-testid="label" />
        <Progress.Value className={className} data-testid="value" />
        <Progress.Track
          render={(props, state) => <section {...props} data-state={state.status} />}
          data-testid="track"
        >
          <Progress.Indicator className={className} style={style} data-testid="indicator" />
        </Progress.Track>
      </Progress.Root>,
    )
    expect(bar(container).className).toBe('is-complete')
    expect(bar(container).style.opacity).toBe('1')
    for (const part of ['label', 'value', 'indicator']) {
      expect(byId(container, part).className).toBe('is-complete')
    }
    expect(byId(container, 'track').tagName).toBe('SECTION')
    expect(byId(container, 'track').getAttribute('data-state')).toBe('complete')
    expect(byId(container, 'indicator').style.width).toBe('100%')
    expect(byId(container, 'indicator').style.opacity).toBe('1')
    expect(seen.every((state) => JSON.stringify(state) === '{"status":"complete"}')).toBe(true)
  })

  it('sets object and callback refs on each part', async () => {
    const refs = Array.from({ length: 5 }, () => React.createRef<HTMLElement>())
    const called: (HTMLElement | null)[] = []
    await render(
      <Progress.Root value={30} ref={refs[0] as React.Ref<HTMLDivElement>}>
        <Progress.Label ref={refs[1] as React.Ref<HTMLSpanElement>} />
        <Progress.Value ref={(el: HTMLElement | null) => called.push(el)} />
        <Progress.Track ref={refs[3] as React.Ref<HTMLDivElement>}>
          <Progress.Indicator ref={refs[4] as React.Ref<HTMLDivElement>} />
        </Progress.Track>
      </Progress.Root>,
    )
    expect(refs[0].current?.getAttribute('role')).toBe('progressbar')
    expect(refs[1].current?.tagName).toBe('SPAN')
    expect(called[0]?.tagName).toBe('SPAN')
    expect(refs[3].current?.tagName).toBe('DIV')
    expect(refs[4].current?.tagName).toBe('DIV')
  })

  it('renders en-US on the server with no aria-labelledby and the hidden "x", and hydrates with no warning', async () => {
    const element = <Bar value={1234.5} max={2000} format={{ maximumFractionDigits: 1 }} />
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
    expect(bar(container).getAttribute('aria-labelledby')).toBe(byId(container, 'label').id)
    act(() => root!.unmount())
    container.remove()
  })

  it('throws outside a Root', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    await expect(render(<Progress.Value />)).rejects.toThrow(
      'Base UI: ProgressRootContext is missing. Progress parts must be placed within <Progress.Root>.',
    )
    error.mockRestore()
  })
})
