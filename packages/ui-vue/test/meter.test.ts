import { createApp, createSSRApp, h, nextTick, ref } from 'vue'
import type { Ref, VNode } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { Meter } from '../src/meter'

const cleanups: (() => void)[] = []
afterEach(() => {
  for (const cleanup of cleanups.splice(0)) cleanup()
})

function mount(render: () => VNode) {
  const container = document.createElement('div')
  document.body.append(container)
  const app = createApp({ render })
  app.mount(container)
  cleanups.push(() => {
    app.unmount()
    container.remove()
  })
  return container
}

const percent = (value: number, locale?: string) =>
  new Intl.NumberFormat(locale, { style: 'percent' }).format(value)
const byId = (container: Element, id: string) =>
  container.querySelector(`[data-testid="${id}"]`) as HTMLElement
const meter = (container: Element) => container.querySelector('[role="meter"]') as HTMLElement

type Props = Record<string, any>
function meters(props: Props) {
  return h(Meter.Root, props, () => [
    h(Meter.Label, { 'data-testid': 'label' }, () => 'Storage'),
    h(Meter.Value, { 'data-testid': 'value' }),
    h(Meter.Track, { 'data-testid': 'track' }, () => [
      h(Meter.Indicator, { 'data-testid': 'indicator' }),
    ]),
  ])
}

function reactive(props: Ref<Props>, view: (props: Props) => VNode = meters) {
  const container = mount(() => view(props.value))
  return {
    container,
    set: async (next: Props) => {
      props.value = next
      await nextTick()
    },
  }
}

const view = () => meters({ value: 1234.5, max: 2000, format: { maximumFractionDigits: 1 } })

describe('Meter: the idioms of the Meter before the primitive', () => {
  it('follows a controlled value on the range attributes, the text and the width', async () => {
    const { container, set } = reactive(ref({ value: 40 }))
    expect(meter(container).getAttribute('aria-valuenow')).toBe('40')
    expect(meter(container).getAttribute('aria-valuemin')).toBe('0')
    expect(meter(container).getAttribute('aria-valuemax')).toBe('100')
    expect(byId(container, 'value').textContent).toBe(percent(0.4))
    expect(byId(container, 'indicator').style.width).toBe('40%')
    expect(meter(container).hasAttribute('data-progressing')).toBe(false)
    await set({ value: 70 })
    expect(meter(container).getAttribute('aria-valuenow')).toBe('70')
    expect(byId(container, 'value').textContent).toBe(percent(0.7))
    expect(byId(container, 'indicator').style.width).toBe('70%')
  })

  it('clamps to `min` and `max`, and takes NaN as `min`', async () => {
    const { container, set } = reactive(ref({ value: 30, min: 20, max: 40 }))
    expect(byId(container, 'indicator').style.width).toBe('50%')
    expect(byId(container, 'value').textContent).toBe(percent(0.5))
    await set({ value: 50, min: 20, max: 40 })
    expect(meter(container).getAttribute('aria-valuenow')).toBe('40')
    await set({ value: Number.NaN, min: 20, max: 40 })
    expect(meter(container).getAttribute('aria-valuenow')).toBe('20')
    expect(byId(container, 'indicator').style.width).toBe('0%')
  })

  it('formats with `format` and `locale`, and follows a change of either', async () => {
    const usd = { style: 'currency', currency: 'USD' } as const
    const { container, set } = reactive(ref({ value: 30, format: usd, locale: 'de-DE' }))
    const text = new Intl.NumberFormat('de-DE', usd).format(30)
    expect(byId(container, 'value').textContent).toBe(text)
    expect(meter(container).getAttribute('aria-valuetext')).toBe(text)
    await set({ value: 30, format: usd, locale: 'en-US' })
    expect(byId(container, 'value').textContent).toBe(
      new Intl.NumberFormat('en-US', usd).format(30),
    )
    await set({ value: 30, locale: 'en-US' })
    expect(byId(container, 'value').textContent).toBe(percent(0.3, 'en-US'))
  })

  it('formats with the runtime locale when none is given', async () => {
    const container = mount(() => meters({ value: 30 }))
    await nextTick()
    expect(byId(container, 'value').textContent).toBe(percent(0.3))
    expect(meter(container).getAttribute('aria-valuetext')).toBe(percent(0.3))
  })

  it('calls `getAriaValueText` with the formatted and the raw value, and an author value wins', async () => {
    const getAriaValueText = vi.fn((formatted: string, value: number) => `${formatted} of ${value}`)
    const { container, set } = reactive(ref({ value: 30, getAriaValueText }))
    expect(getAriaValueText).toHaveBeenLastCalledWith(percent(0.3), 30)
    expect(meter(container).getAttribute('aria-valuetext')).toBe(`${percent(0.3)} of 30`)
    await set({ value: 30, 'aria-valuetext': 'custom' })
    expect(meter(container).getAttribute('aria-valuetext')).toBe('custom')
  })

  it('calls the Value slot with the formatted and the raw value', async () => {
    const slot = vi.fn((formatted: string, value: number) => h('b', `${formatted}:${value}`))
    const { container, set } = reactive(ref<Props>({ value: 30 }), (p) =>
      h(Meter.Root, p, () => [h(Meter.Value, { 'data-testid': 'value' }, slot)]),
    )
    expect(byId(container, 'value').innerHTML).toBe(`<b>${percent(0.3)}:30</b>`)
    expect(byId(container, 'value').getAttribute('aria-hidden')).toBe('true')
    await set({ value: 60 })
    expect(slot).toHaveBeenLastCalledWith(percent(0.6), 60)
  })

  it("names the root by the Label's id, the author's id winning, and drops it with the Label", async () => {
    const mode = ref<'auto' | 'own' | 'none'>('auto')
    const container = mount(() =>
      h(Meter.Root, { value: 30 }, () =>
        mode.value === 'none'
          ? []
          : [
              h(
                Meter.Label,
                { 'data-testid': 'label', ...(mode.value === 'own' ? { id: 'mine' } : {}) },
                () => 'Storage',
              ),
            ],
      ),
    )
    await nextTick()
    const label = byId(container, 'label')
    expect(label.getAttribute('role')).toBe('presentation')
    expect(label.id).not.toBe('')
    expect(meter(container).getAttribute('aria-labelledby')).toBe(label.id)
    mode.value = 'own'
    await nextTick()
    expect(meter(container).getAttribute('aria-labelledby')).toBe('mine')
    mode.value = 'none'
    await nextTick()
    expect(meter(container).getAttribute('aria-labelledby')).toBe(null)
  })

  it('appends the hidden "x" last in the Root', () => {
    const container = mount(() => meters({ value: 30 }))
    const last = meter(container).lastElementChild!
    expect(last.textContent).toBe('x')
    expect(last.getAttribute('role')).toBe('presentation')
    expect(last.getAttribute('style')).toContain('1px')
  })

  it('passes an empty state to `render`, `className` and `style` functions of each part', () => {
    const seen: unknown[] = []
    const className = (state: object) => {
      seen.push(state)
      return 'is-meter'
    }
    const container = mount(() =>
      h(Meter.Root, { value: 100, className, style: () => ({ opacity: 0.5 }) }, () => [
        h(Meter.Label, { className, 'data-testid': 'label' }),
        h(Meter.Value, { className, 'data-testid': 'value' }),
        h(
          Meter.Track,
          {
            render: (props: Props) => h('section', props),
            'data-testid': 'track',
          },
          () => [h(Meter.Indicator, { className, 'data-testid': 'indicator' })],
        ),
      ]),
    )
    expect(meter(container).style.opacity).toBe('0.5')
    for (const part of ['label', 'value', 'indicator']) {
      expect(byId(container, part).className).toBe('is-meter')
    }
    expect(byId(container, 'track').tagName).toBe('SECTION')
    expect(byId(container, 'indicator').style.width).toBe('100%')
    expect(seen.every((state) => JSON.stringify(state) === '{}')).toBe(true)
  })

  it('keeps a `class` attribute and an object `style`, with a `render` element', () => {
    const container = mount(() =>
      h(Meter.Root, { value: 50, class: 'a', style: { color: 'red' } }, () => [
        h(Meter.Indicator, {
          class: 'b',
          style: { color: 'blue' },
          render: h('section'),
          'data-testid': 'indicator',
        }),
      ]),
    )
    expect(meter(container).className).toBe('a')
    expect(meter(container).style.color).toBe('red')
    expect(byId(container, 'indicator').className).toBe('b')
    expect(byId(container, 'indicator').tagName).toBe('SECTION')
    expect(byId(container, 'indicator').style.color).toBe('blue')
    expect(byId(container, 'indicator').style.width).toBe('50%')
  })

  it('sets component and function refs on each part', () => {
    const root = ref<any>(null)
    const label = ref<any>(null)
    const indicator = ref<any>(null)
    const called: (any | null)[] = []
    mount(() =>
      h(Meter.Root, { value: 30, ref: root }, () => [
        h(Meter.Label, { ref: label }),
        h(Meter.Value, { ref: (el: any) => called.push(el) }),
        h(Meter.Track, null, () => [h(Meter.Indicator, { ref: indicator })]),
      ]),
    )
    expect(root.value.$el.getAttribute('role')).toBe('meter')
    expect(label.value.$el.tagName).toBe('SPAN')
    expect(called.find(Boolean).$el.tagName).toBe('SPAN')
    expect(indicator.value.$el.tagName).toBe('DIV')
  })

  it('renders en-US on the server with no aria-labelledby and the hidden "x", and hydrates with no warning', async () => {
    const html = await renderToString(createSSRApp({ render: view }))
    const expected = (1234.5).toLocaleString('en-US', { maximumFractionDigits: 1 })
    expect(html).not.toContain('aria-labelledby')
    expect(html).toContain(`aria-valuetext="${expected}"`)
    expect(html).toContain(`>${expected}</span>`)
    expect(html).toMatch(/width:\s*61\.725%/)
    expect(html).toMatch(/<span role="presentation" style="[^"]+">x<\/span><\/div>$/)
    const container = document.createElement('div')
    container.innerHTML = html
    document.body.append(container)
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const app = createSSRApp({ render: view })
    app.mount(container)
    await nextTick()
    expect(error).not.toHaveBeenCalled()
    expect(warn).not.toHaveBeenCalled()
    error.mockRestore()
    warn.mockRestore()
    expect(meter(container).getAttribute('aria-labelledby')).toBe(byId(container, 'label').id)
    app.unmount()
    container.remove()
  })

  it('throws outside a Root', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const app = createApp({ render: () => h(Meter.Value) })
    let thrown: unknown
    app.config.errorHandler = (caught) => {
      thrown = caught
    }
    app.mount(document.createElement('div'))
    expect((thrown as Error).message).toBe(
      'Base UI: MeterRootContext is missing. Meter parts must be placed within <Meter.Root>.',
    )
    error.mockRestore()
    warn.mockRestore()
  })
})
