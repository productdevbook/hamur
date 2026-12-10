import { createApp, createSSRApp, defineComponent, h, nextTick, ref } from 'vue'
import type { Ref, VNode } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { Progress } from '../src/progress'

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
const bar = (container: Element) => container.querySelector('[role="progressbar"]') as HTMLElement

type Props = Record<string, any>
const bare = (props: Props) => h(Progress.Root, props)
function bars(props: Props) {
  return h(Progress.Root, props, () => [
    h(Progress.Label, { 'data-testid': 'label' }, () => 'Upload'),
    h(Progress.Value, { 'data-testid': 'value' }),
    h(Progress.Track, { 'data-testid': 'track' }, () => [
      h(Progress.Indicator, { 'data-testid': 'indicator' }),
    ]),
  ])
}

function reactive(props: Ref<Props>, view: (props: Props) => VNode = bars) {
  const container = mount(() => view(props.value))
  return {
    container,
    set: async (next: Props) => {
      props.value = next
      await nextTick()
    },
  }
}

const PARTS = ['label', 'value', 'track', 'indicator']
const opacity = (state: { status: string }) => ({ opacity: state.status === 'complete' ? 1 : 0.5 })

const view = () => bars({ value: 1234.5, max: 2000, format: { maximumFractionDigits: 1 } })

describe('Progress: the idioms of the Progress before the primitive', () => {
  it('follows a controlled value through every status on every part', async () => {
    const { container, set } = reactive(ref({ value: null }))
    const status = (name: string) =>
      [bar(container), ...PARTS.map((part) => byId(container, part))].every((el) =>
        el.hasAttribute(`data-${name}`),
      )
    expect(status('indeterminate')).toBe(true)
    expect(bar(container).getAttribute('aria-valuenow')).toBe(null)
    expect(bar(container).getAttribute('aria-valuetext')).toBe('indeterminate progress')
    expect(byId(container, 'value').textContent).toBe('')
    expect(byId(container, 'indicator').getAttribute('style')).toBe(null)
    await set({ value: 40 })
    expect(status('progressing')).toBe(true)
    expect(status('indeterminate')).toBe(false)
    expect(bar(container).getAttribute('aria-valuenow')).toBe('40')
    expect(byId(container, 'value').textContent).toBe(percent(0.4))
    expect(byId(container, 'indicator').style.width).toBe('40%')
    await set({ value: 100 })
    expect(status('complete')).toBe(true)
    expect(status('progressing')).toBe(false)
  })

  it('clamps to `min` and `max` and normalizes the percentage over the range', async () => {
    const { container, set } = reactive(ref({ value: 30, min: 20, max: 40 }))
    expect(bar(container).getAttribute('aria-valuemin')).toBe('20')
    expect(bar(container).getAttribute('aria-valuemax')).toBe('40')
    expect(byId(container, 'indicator').style.width).toBe('50%')
    expect(byId(container, 'value').textContent).toBe(percent(0.5))
    await set({ value: 50, min: 20, max: 40 })
    expect(bar(container).getAttribute('aria-valuenow')).toBe('40')
    expect(bar(container).hasAttribute('data-complete')).toBe(true)
  })

  it('formats with `format` and `locale`, and follows a change of either', async () => {
    const usd = { style: 'currency', currency: 'USD' } as const
    const { container, set } = reactive(ref({ value: 30, format: usd, locale: 'de-DE' }))
    const text = new Intl.NumberFormat('de-DE', usd).format(30)
    expect(byId(container, 'value').textContent).toBe(text)
    expect(bar(container).getAttribute('aria-valuetext')).toBe(text)
    await set({ value: 30, format: usd, locale: 'en-US' })
    expect(byId(container, 'value').textContent).toBe(
      new Intl.NumberFormat('en-US', usd).format(30),
    )
    await set({ value: 30, locale: 'en-US' })
    expect(byId(container, 'value').textContent).toBe(percent(0.3, 'en-US'))
  })

  it('formats with the runtime locale when none is given', async () => {
    const container = mount(() => bars({ value: 30 }))
    await nextTick()
    expect(byId(container, 'value').textContent).toBe(percent(0.3))
    expect(bar(container).getAttribute('aria-valuetext')).toBe(percent(0.3))
  })

  it('calls `getAriaValueText` with the formatted and the raw value, and an author value wins', async () => {
    const getAriaValueText = vi.fn((formatted: string, value: number | null) =>
      value == null ? 'waiting' : `${formatted} done`,
    )
    const { container, set } = reactive(ref({ value: 30, getAriaValueText }))
    expect(getAriaValueText).toHaveBeenLastCalledWith(percent(0.3), 30)
    expect(bar(container).getAttribute('aria-valuetext')).toBe(`${percent(0.3)} done`)
    await set({ value: null, getAriaValueText })
    expect(getAriaValueText).toHaveBeenLastCalledWith('', null)
    expect(bar(container).getAttribute('aria-valuetext')).toBe('waiting')
    await set({ value: 30, 'aria-valuetext': 'custom' })
    expect(bar(container).getAttribute('aria-valuetext')).toBe('custom')
  })

  it('calls the Value slot with the formatted and the raw value', async () => {
    const slot = vi.fn((formatted: string | null, value: number | null) =>
      h('b', `${formatted}:${value}`),
    )
    const props = ref<Props>({ value: 30 })
    const { container, set } = reactive(props, (p) =>
      h(Progress.Root, p, () => [h(Progress.Value, { 'data-testid': 'value' }, slot)]),
    )
    expect(byId(container, 'value').innerHTML).toBe(`<b>${percent(0.3)}:30</b>`)
    expect(byId(container, 'value').getAttribute('aria-hidden')).toBe('true')
    await set({ value: null })
    expect(slot).toHaveBeenLastCalledWith('indeterminate', null)
  })

  it("names the root by the Label's id, the author's id winning, and drops it with the Label", async () => {
    const props = ref<Props>({ value: 30 })
    const mode = ref<'auto' | 'own' | 'none'>('auto')
    const container = mount(() =>
      h(Progress.Root, props.value, () =>
        mode.value === 'none'
          ? []
          : [
              h(
                Progress.Label,
                { 'data-testid': 'label', ...(mode.value === 'own' ? { id: 'mine' } : {}) },
                () => 'Upload',
              ),
            ],
      ),
    )
    await nextTick()
    const label = byId(container, 'label')
    expect(label.getAttribute('role')).toBe('presentation')
    expect(label.id).not.toBe('')
    expect(bar(container).getAttribute('aria-labelledby')).toBe(label.id)
    mode.value = 'own'
    await nextTick()
    expect(bar(container).getAttribute('aria-labelledby')).toBe('mine')
    mode.value = 'none'
    await nextTick()
    expect(bar(container).getAttribute('aria-labelledby')).toBe(null)
  })

  it('appends the hidden "x" last in the Root', () => {
    const container = mount(() => bars({ value: 30 }))
    const last = bar(container).lastElementChild!
    expect(last.textContent).toBe('x')
    expect(last.getAttribute('role')).toBe('presentation')
    expect(last.getAttribute('style')).toContain('1px')
  })

  it('passes the state to `render`, `className` and `style` functions of each part', () => {
    const seen: unknown[] = []
    const className = (state: { status: string }) => {
      seen.push(state)
      return `is-${state.status}`
    }
    const container = mount(() =>
      h(Progress.Root, { value: 100, className, style: opacity }, () => [
        h(Progress.Label, { className, 'data-testid': 'label' }),
        h(Progress.Value, { className, 'data-testid': 'value' }),
        h(
          Progress.Track,
          {
            render: (props: Props, state: { status: string }) =>
              h('section', { ...props, 'data-state': state.status }),
            'data-testid': 'track',
          },
          () => [
            h(Progress.Indicator, {
              className,
              style: opacity,
              'data-testid': 'indicator',
            }),
          ],
        ),
      ]),
    )
    expect(bar(container).className).toBe('is-complete')
    expect(bar(container).style.opacity).toBe('1')
    for (const part of ['label', 'value']) {
      expect(byId(container, part).className).toBe('is-complete')
    }
    expect(byId(container, 'indicator').className).toBe('is-complete')
    expect(byId(container, 'track').tagName).toBe('SECTION')
    expect(byId(container, 'track').getAttribute('data-state')).toBe('complete')
    expect(byId(container, 'indicator').style.width).toBe('100%')
    expect(byId(container, 'indicator').style.opacity).toBe('1')
    expect(seen.every((state) => JSON.stringify(state) === '{"status":"complete"}')).toBe(true)
  })

  it('keeps a `class` attribute on each part', () => {
    const container = mount(() =>
      h(Progress.Root, { value: 50, class: 'a' }, () => [
        h(Progress.Indicator, { class: 'b', 'data-testid': 'indicator' }),
      ]),
    )
    expect(bar(container).className).toBe('a')
    expect(byId(container, 'indicator').className).toBe('b')
  })

  it('accepts an object `style` and a `render` element', () => {
    const container = mount(() =>
      h(Progress.Root, { value: 50, style: { color: 'red' } }, () => [
        h(Progress.Indicator, {
          style: { color: 'blue' },
          render: h('section'),
          'data-testid': 'indicator',
        }),
      ]),
    )
    expect(bar(container).style.color).toBe('red')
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
      h(Progress.Root, { value: 30, ref: root }, () => [
        h(Progress.Label, { ref: label }),
        h(Progress.Value, { ref: (el: any) => called.push(el) }),
        h(Progress.Track, null, () => [h(Progress.Indicator, { ref: indicator })]),
      ]),
    )
    expect(root.value.$el.getAttribute('role')).toBe('progressbar')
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
    expect(bar(container).getAttribute('aria-labelledby')).toBe(byId(container, 'label').id)
    app.unmount()
    container.remove()
  })

  it('throws outside a Root', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const app = createApp({ render: () => h(Progress.Value) })
    let thrown: unknown
    app.config.errorHandler = (caught) => {
      thrown = caught
    }
    app.mount(document.createElement('div'))
    expect((thrown as Error).message).toBe(
      'Base UI: ProgressRootContext is missing. Progress parts must be placed within <Progress.Root>.',
    )
    error.mockRestore()
    warn.mockRestore()
  })

  it('works as a template component', () => {
    const Bar = defineComponent({
      setup: () => () => bare({ value: 10 }),
    })
    const container = mount(() => h(Bar))
    expect(bar(container).getAttribute('aria-valuenow')).toBe('10')
  })
})
