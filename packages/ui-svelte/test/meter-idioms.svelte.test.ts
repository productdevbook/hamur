import { flushSync, mount, tick, unmount } from 'svelte'
import { afterEach, describe, expect, it, vi } from 'vitest'
import MeterAuditFixture from './fixtures/MeterAuditFixture.svelte'

const apps: Record<string, any>[] = []
afterEach(() => {
  for (const app of apps.splice(0)) unmount(app)
  document.body.innerHTML = ''
})

async function render(props: Record<string, any> = {}) {
  const container = document.createElement('div')
  document.body.append(container)
  const current = $state({ ...props, root: { value: 30, ...props.root } })
  apps.push(mount(MeterAuditFixture, { target: container, props: current }))
  flushSync()
  await tick()
  const get = (id: string) => container.querySelector(`[data-testid=${id}]`) as HTMLElement
  return {
    container,
    root: () => get('root'),
    track: () => get('track'),
    indicator: () => get('indicator'),
    value: () => get('value'),
    label: () => get('label'),
    async update(next: Record<string, any>) {
      Object.assign(current, next)
      await tick()
    },
    async setRoot(next: Record<string, any>) {
      current.root = { ...current.root, ...next }
      await tick()
    },
  }
}

const percent = (value: number) =>
  new Intl.NumberFormat(undefined, { style: 'percent' }).format(value)

describe('Meter: value and range', () => {
  it('follows value and writes no status attribute', async () => {
    const view = await render()
    expect(view.root().getAttribute('role')).toBe('meter')
    expect(view.root().getAttribute('aria-valuenow')).toBe('30')
    expect(view.root().getAttribute('aria-valuemin')).toBe('0')
    expect(view.root().getAttribute('aria-valuemax')).toBe('100')
    expect(view.indicator().style.width).toBe('30%')
    expect(
      view
        .root()
        .getAttributeNames()
        .filter((name) => name.startsWith('data-') && name !== 'data-testid'),
    ).toEqual(['data-slot'])
    await view.setRoot({ value: 80 })
    expect(view.root().getAttribute('aria-valuenow')).toBe('80')
    expect(view.indicator().style.width).toBe('80%')
    expect(view.value().textContent).toBe(percent(0.8))
  })

  it('clamps to min and max and measures the range', async () => {
    const view = await render({ root: { value: 130, min: 20, max: 120 } })
    expect(view.root().getAttribute('aria-valuenow')).toBe('120')
    await view.setRoot({ value: 70 })
    expect(view.indicator().style.width).toBe('50%')
    await view.setRoot({ value: 5 })
    expect(view.root().getAttribute('aria-valuenow')).toBe('20')
    expect(view.indicator().style.width).toBe('0%')
  })

  it('treats NaN as min and min equal to max as 0%', async () => {
    const view = await render({ root: { value: NaN, min: 10, max: 50 } })
    expect(view.root().getAttribute('aria-valuenow')).toBe('10')
    await view.setRoot({ value: 5, min: 5, max: 5 })
    expect(view.indicator().style.width).toBe('0%')
  })
})

describe('Meter: text', () => {
  it('formats with format and locale, and follows their changes', async () => {
    const format = { style: 'currency', currency: 'USD' } as const
    const view = await render({ root: { value: 30, format, locale: 'de-DE' } })
    const german = new Intl.NumberFormat('de-DE', format).format(30)
    expect(view.value().textContent).toBe(german)
    expect(view.root().getAttribute('aria-valuetext')).toBe(german)
    await view.setRoot({ locale: 'en-US' })
    expect(view.value().textContent).toBe(new Intl.NumberFormat('en-US', format).format(30))
    await view.setRoot({ format: { maximumFractionDigits: 0 } })
    expect(view.value().textContent).toBe(
      new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 }).format(30),
    )
  })

  it('uses the runtime locale by default', async () => {
    const view = await render()
    expect(view.value().textContent).toBe(percent(0.3))
    expect(view.root().getAttribute('aria-valuetext')).toBe(percent(0.3))
  })

  it('calls getAriaValueText with the formatted and raw value, and lets an author attribute win', async () => {
    const getAriaValueText = vi.fn((formatted: string) => `${formatted} used`)
    const view = await render({ root: { value: 30, getAriaValueText } })
    expect(getAriaValueText).toHaveBeenLastCalledWith(percent(0.3), 30)
    expect(view.root().getAttribute('aria-valuetext')).toBe(`${percent(0.3)} used`)
    await view.setRoot({ 'aria-valuetext': 'custom' })
    expect(view.root().getAttribute('aria-valuetext')).toBe('custom')
  })

  it('passes the formatted and raw value to the children snippet', async () => {
    const view = await render({ snippetValue: true })
    expect(view.value().textContent).toBe(`${percent(0.3)}|30`)
    await view.setRoot({ value: 55.5 })
    expect(view.value().textContent).toBe(`${percent(0.555)}|55.5`)
  })

  it('writes the hidden x last in the root, and aria-hidden on the value', async () => {
    const view = await render()
    const hidden = view.root().lastElementChild as HTMLElement
    expect(hidden.getAttribute('role')).toBe('presentation')
    expect(hidden.textContent).toBe('x')
    expect(view.value().getAttribute('aria-hidden')).toBe('true')
  })
})

describe('Meter: label', () => {
  it('names the root once mounted, and unnames it on removal', async () => {
    const view = await render()
    const id = view.label().id
    expect(id).toBeTruthy()
    expect(view.root().getAttribute('aria-labelledby')).toBe(id)
    expect(view.label().getAttribute('role')).toBe('presentation')
    await view.update({ showLabel: false })
    expect(view.root().hasAttribute('aria-labelledby')).toBe(false)
  })

  it('uses the id the author gives', async () => {
    const view = await render({ label: { id: 'mine' } })
    expect(view.label().id).toBe('mine')
    expect(view.root().getAttribute('aria-labelledby')).toBe('mine')
  })
})

describe('Meter: part props', () => {
  it.each(['root', 'track', 'indicator', 'value', 'label'])(
    'renders the %s with a render snippet',
    async (part) => {
      const view = await render({ renderPart: part })
      const element = view.container.querySelector('[data-rendered]') as HTMLElement
      expect(element.tagName).toBe('I')
      expect(element.getAttribute('data-testid')).toBe(part)
    },
  )

  it('keeps the indicator width on a render snippet', async () => {
    const view = await render({ renderPart: 'indicator' })
    expect(view.indicator().style.width).toBe('30%')
  })

  it('binds a ref on every part', async () => {
    const record = vi.fn()
    const view = await render({ record })
    const refs = record.mock.calls.at(-1)?.[1]
    expect(refs.root).toBe(view.root())
    expect(refs.track).toBe(view.track())
    expect(refs.indicator).toBe(view.indicator())
    expect(refs.value).toBe(view.value())
    expect(refs.label).toBe(view.label())
  })

  it('takes class as an array and a function of the state', async () => {
    const view = await render({
      root: { value: 30, class: ['a', { b: true }] },
      track: { class: () => 'from-function' },
      indicator: { class: 'plain' },
    })
    expect(view.root().className).toBe('a b')
    expect(view.track().className).toBe('from-function')
    expect(view.indicator().className).toBe('plain')
  })

  it('takes style as an object, string and function, beside the indicator width', async () => {
    const view = await render({
      root: { value: 30, style: { color: 'red' } },
      track: { style: 'color: blue' },
      indicator: { style: () => ({ opacity: '0.5' }) },
    })
    expect(view.root().style.color).toBe('red')
    expect(view.track().style.color).toBe('blue')
    expect(view.indicator().style.width).toBe('30%')
    expect(view.indicator().style.opacity).toBe('0.5')
    await view.setRoot({ value: 60 })
    expect(view.indicator().style.width).toBe('60%')
  })

  it('passes attributes and handlers through', async () => {
    const onclick = vi.fn()
    const view = await render({ root: { value: 30, onclick, 'data-extra': 'x', title: 't' } })
    view.root().click()
    expect(onclick).toHaveBeenCalledTimes(1)
    expect(view.root().getAttribute('data-extra')).toBe('x')
    expect(view.root().title).toBe('t')
  })
})
