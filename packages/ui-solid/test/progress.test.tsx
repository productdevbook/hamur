import { createSignal, flush, Show } from 'solid-js'
import { render } from '@solidjs/testing-library'
import { vi } from 'vitest'
import { Progress } from '../src/progress'

const percent = (value: number, locale?: string) =>
  new Intl.NumberFormat(locale, { style: 'percent' }).format(value)
const byId = (container: Element, id: string) =>
  container.querySelector(`[data-testid="${id}"]`) as HTMLElement
const bar = (container: Element) => container.querySelector('[role="progressbar"]') as HTMLElement

async function settle() {
  flush()
  await new Promise((resolve) => setTimeout(resolve, 0))
  flush()
}

const style = (state: Progress.Root.State) => ({
  opacity: state.status === 'complete' ? 1 : 0.5,
})

const PARTS = ['label', 'value', 'track', 'indicator']

function Bar(props: Partial<Progress.Root.Props> & { value: number | null }) {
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

describe('Progress: the idioms of the Progress before the primitive', () => {
  it('follows a controlled value through every status on every part', () => {
    const [value, setValue] = createSignal<number | null>(null)
    const { container } = render(() => <Bar value={value()} />)
    flush()
    const has = (name: string) =>
      [bar(container), ...PARTS.map((part) => byId(container, part))].every((el) =>
        el.hasAttribute(`data-${name}`),
      )
    expect(has('indeterminate')).toBe(true)
    expect(bar(container).getAttribute('aria-valuenow')).toBe(null)
    expect(bar(container).getAttribute('aria-valuetext')).toBe('indeterminate progress')
    expect(byId(container, 'value').textContent).toBe('')
    expect(byId(container, 'indicator').getAttribute('style')).toBe(null)
    setValue(40)
    flush()
    expect(has('progressing')).toBe(true)
    expect(has('indeterminate')).toBe(false)
    expect(bar(container).getAttribute('aria-valuenow')).toBe('40')
    expect(byId(container, 'value').textContent).toBe(percent(0.4))
    expect(byId(container, 'indicator').style.width).toBe('40%')
    setValue(100)
    flush()
    expect(has('complete')).toBe(true)
    expect(has('progressing')).toBe(false)
  })

  it('clamps to `min` and `max` and normalizes the percentage over the range', () => {
    const [value, setValue] = createSignal(30)
    const { container } = render(() => <Bar value={value()} min={20} max={40} />)
    flush()
    expect(bar(container).getAttribute('aria-valuemin')).toBe('20')
    expect(bar(container).getAttribute('aria-valuemax')).toBe('40')
    expect(byId(container, 'indicator').style.width).toBe('50%')
    expect(byId(container, 'value').textContent).toBe(percent(0.5))
    setValue(50)
    flush()
    expect(bar(container).getAttribute('aria-valuenow')).toBe('40')
    expect(bar(container).hasAttribute('data-complete')).toBe(true)
  })

  it('formats with `format` and `locale`, and follows a change of either', () => {
    const usd = { style: 'currency', currency: 'USD' } as const
    const [locale, setLocale] = createSignal('de-DE')
    const [format, setFormat] = createSignal<Intl.NumberFormatOptions | undefined>(usd)
    const { container } = render(() => <Bar value={30} format={format()} locale={locale()} />)
    flush()
    const text = new Intl.NumberFormat('de-DE', usd).format(30)
    expect(byId(container, 'value').textContent).toBe(text)
    expect(bar(container).getAttribute('aria-valuetext')).toBe(text)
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
    const getAriaValueText = vi.fn((formatted: string, value: number | null) =>
      value == null ? 'waiting' : `${formatted} done`,
    )
    const [value, setValue] = createSignal<number | null>(30)
    const { container } = render(() => <Bar value={value()} getAriaValueText={getAriaValueText} />)
    flush()
    expect(getAriaValueText).toHaveBeenLastCalledWith(percent(0.3), 30)
    expect(bar(container).getAttribute('aria-valuetext')).toBe(`${percent(0.3)} done`)
    setValue(null)
    flush()
    expect(getAriaValueText).toHaveBeenLastCalledWith('', null)
    expect(bar(container).getAttribute('aria-valuetext')).toBe('waiting')
    const own = render(() => (
      <Bar value={30} getAriaValueText={getAriaValueText} aria-valuetext="custom" />
    ))
    flush()
    expect(bar(own.container).getAttribute('aria-valuetext')).toBe('custom')
  })

  it('passes the Value children function the formatted and the raw value', () => {
    const children = vi.fn((formatted: string | null, value: number | null) => (
      <b>{`${formatted}:${value}`}</b>
    ))
    const [value, setValue] = createSignal<number | null>(30)
    const { container } = render(() => (
      <Progress.Root value={value()}>
        <Progress.Value data-testid="value">{children}</Progress.Value>
      </Progress.Root>
    ))
    flush()
    expect(byId(container, 'value').innerHTML).toBe(`<b>${percent(0.3)}:30</b>`)
    expect(byId(container, 'value').getAttribute('aria-hidden')).toBe('true')
    setValue(null)
    flush()
    expect(children).toHaveBeenLastCalledWith('indeterminate', null)
    expect(byId(container, 'value').innerHTML).toBe('<b>indeterminate:null</b>')
  })

  it("names the root by the Label's id, the author's id winning, and drops it with the Label", async () => {
    const [id, setId] = createSignal<string | undefined>()
    const [shown, setShown] = createSignal(true)
    const { container } = render(() => (
      <Progress.Root value={30}>
        <Show when={shown()}>
          <Progress.Label id={id()} data-testid="label">
            Upload
          </Progress.Label>
        </Show>
      </Progress.Root>
    ))
    flush()
    const label = byId(container, 'label')
    expect(label.getAttribute('role')).toBe('presentation')
    expect(label.id).not.toBe('')
    expect(bar(container).getAttribute('aria-labelledby')).toBe(label.id)
    setId('mine')
    await settle()
    expect(byId(container, 'label').id).toBe('mine')
    expect(bar(container).getAttribute('aria-labelledby')).toBe('mine')
    setShown(false)
    await settle()
    expect(bar(container).getAttribute('aria-labelledby')).toBe(null)
  })

  it('passes the state to `render`, `className` and `style` functions of each part', () => {
    const seen: unknown[] = []
    const className = (state: Progress.Root.State) => {
      seen.push(state)
      return `is-${state.status}`
    }
    const { container } = render(() => (
      <Progress.Root value={100} className={className} style={style}>
        <Progress.Label className={className} data-testid="label" />
        <Progress.Value className={className} data-testid="value" />
        <Progress.Track
          render={(props, state) => <section {...props} data-state={state.status} />}
          data-testid="track"
        >
          <Progress.Indicator className={className} style={style} data-testid="indicator" />
        </Progress.Track>
      </Progress.Root>
    ))
    flush()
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

  it('takes a `class` string and a style object on the Root', () => {
    const { container } = render(() => (
      <Progress.Root value={30} class="bar" style={{ 'background-color': 'red' }} />
    ))
    flush()
    expect(bar(container).className).toBe('bar')
    expect(bar(container).style.backgroundColor).toBe('red')
  })

  it('gives each part to an object ref and a callback ref', () => {
    const root: { current: HTMLElement | null } = { current: null }
    const label: { current: HTMLElement | null } = { current: null }
    const track: { current: HTMLElement | null } = { current: null }
    const indicator = vi.fn()
    const value = vi.fn()
    render(() => (
      <Progress.Root value={30} ref={root}>
        <Progress.Label ref={label} />
        <Progress.Value ref={value} />
        <Progress.Track ref={track}>
          <Progress.Indicator ref={indicator} />
        </Progress.Track>
      </Progress.Root>
    ))
    flush()
    expect(root.current?.getAttribute('role')).toBe('progressbar')
    expect(label.current?.tagName).toBe('SPAN')
    expect(value.mock.calls[0][0].tagName).toBe('SPAN')
    expect(track.current?.tagName).toBe('DIV')
    expect(indicator.mock.calls[0][0].tagName).toBe('DIV')
  })

  it('ends the Root with the hidden "x"', () => {
    const { container } = render(() => <Bar value={30} />)
    flush()
    const last = bar(container).lastElementChild as HTMLElement
    expect(last.getAttribute('role')).toBe('presentation')
    expect(last.textContent).toBe('x')
  })

  it('throws outside a Root', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    expect(() => render(() => <Progress.Value />)).toThrow(
      'Base UI: ProgressRootContext is missing. Progress parts must be placed within <Progress.Root>.',
    )
    error.mockRestore()
  })
})
