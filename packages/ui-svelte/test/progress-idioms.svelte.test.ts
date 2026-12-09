import { flushSync, mount, tick, unmount } from 'svelte'
import { afterEach, describe, expect, it, vi } from 'vitest'
import ProgressAuditFixture from './fixtures/ProgressAuditFixture.svelte'

const apps: Record<string, any>[] = []
afterEach(() => {
  for (const app of apps.splice(0)) unmount(app)
  document.body.innerHTML = ''
})

async function render(props: Record<string, any> = {}) {
  const container = document.createElement('div')
  document.body.append(container)
  const current = $state({ ...props, root: { value: 30, ...props.root } })
  apps.push(mount(ProgressAuditFixture, { target: container, props: current }))
  flushSync()
  await tick()
  const get = (id: string) => container.querySelector(`[data-testid=${id}]`) as HTMLElement
  const parts = () => [get('root'), get('track'), get('indicator'), get('value'), get('label')]
  return {
    container,
    parts,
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

describe('Progress: value and range', () => {
  it('follows value through the statuses on every part', async () => {
    const view = await render()
    for (const part of view.parts()) expect(part.hasAttribute('data-progressing')).toBe(true)
    await view.setRoot({ value: 100 })
    for (const part of view.parts()) {
      expect(part.hasAttribute('data-complete')).toBe(true)
      expect(part.hasAttribute('data-progressing')).toBe(false)
    }
    expect(view.root().getAttribute('aria-valuenow')).toBe('100')
    expect(view.indicator().style.width).toBe('100%')
    await view.setRoot({ value: 40 })
    expect(view.root().getAttribute('aria-valuenow')).toBe('40')
    expect(view.indicator().style.width).toBe('40%')
    expect(view.value().textContent).toBe(percent(0.4))
  })

  it.each([null, NaN, Infinity])('is indeterminate for %s', async (value) => {
    const view = await render({ root: { value } })
    for (const part of view.parts()) expect(part.hasAttribute('data-indeterminate')).toBe(true)
    expect(view.root().hasAttribute('aria-valuenow')).toBe(false)
    expect(view.root().getAttribute('aria-valuetext')).toBe('indeterminate progress')
    expect(view.value().textContent).toBe('')
    expect(view.indicator().style.width).toBe('')
  })

  it('leaves and enters indeterminate', async () => {
    const view = await render()
    await view.setRoot({ value: null })
    expect(view.root().hasAttribute('data-indeterminate')).toBe(true)
    expect(view.value().textContent).toBe('')
    await view.setRoot({ value: 10 })
    expect(view.root().hasAttribute('data-progressing')).toBe(true)
    expect(view.value().textContent).toBe(percent(0.1))
  })

  it('clamps to min and max and measures the range', async () => {
    const view = await render({ root: { value: 130, min: 20, max: 120 } })
    expect(view.root().getAttribute('aria-valuemin')).toBe('20')
    expect(view.root().getAttribute('aria-valuemax')).toBe('120')
    expect(view.root().getAttribute('aria-valuenow')).toBe('120')
    expect(view.root().hasAttribute('data-complete')).toBe(true)
    await view.setRoot({ value: 70 })
    expect(view.indicator().style.width).toBe('50%')
    await view.setRoot({ value: 5 })
    expect(view.root().getAttribute('aria-valuenow')).toBe('20')
    expect(view.indicator().style.width).toBe('0%')
  })

  it('treats min equal to max as 0%', async () => {
    const view = await render({ root: { value: 5, min: 5, max: 5 } })
    expect(view.indicator().style.width).toBe('0%')
  })
})

describe('Progress: text', () => {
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
    const getAriaValueText = vi.fn((formatted: string) => `${formatted} done`)
    const view = await render({ root: { value: 30, getAriaValueText } })
    expect(getAriaValueText).toHaveBeenLastCalledWith(percent(0.3), 30)
    expect(view.root().getAttribute('aria-valuetext')).toBe(`${percent(0.3)} done`)
    await view.setRoot({ value: null })
    expect(getAriaValueText).toHaveBeenLastCalledWith('', null)
    await view.setRoot({ value: 30, 'aria-valuetext': 'custom' })
    expect(view.root().getAttribute('aria-valuetext')).toBe('custom')
  })

  it('passes the formatted and raw value to the children snippet', async () => {
    const view = await render({ snippetValue: true })
    expect(view.value().textContent).toBe(`${percent(0.3)}|30`)
    await view.setRoot({ value: 55.5 })
    expect(view.value().textContent).toBe(`${percent(0.555)}|55.5`)
    await view.setRoot({ value: null })
    expect(view.value().textContent).toBe('indeterminate|')
  })

  it('writes the hidden x last in the root, and aria-hidden on the value', async () => {
    const view = await render()
    const hidden = view.root().lastElementChild as HTMLElement
    expect(hidden.getAttribute('role')).toBe('presentation')
    expect(hidden.textContent).toBe('x')
    expect(view.value().getAttribute('aria-hidden')).toBe('true')
  })
})

describe('Progress: label', () => {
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

describe('Progress: part props', () => {
  it.each(['root', 'track', 'indicator', 'value', 'label'])(
    'renders the %s with a render snippet',
    async (part) => {
      const view = await render({ renderPart: part })
      const element = view.container.querySelector('[data-rendered]') as HTMLElement
      expect(element.tagName).toBe('I')
      expect(element.getAttribute('data-rendered')).toBe('progressing')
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
      track: { class: (state: { status: string }) => `track-${state.status}` },
      indicator: { class: 'plain' },
    })
    expect(view.root().className).toBe('a b')
    expect(view.track().className).toBe('track-progressing')
    expect(view.indicator().className).toBe('plain')
    await view.setRoot({ value: 100 })
    expect(view.track().className).toBe('track-complete')
  })

  it('takes style as an object, string and function, beside the indicator width', async () => {
    const view = await render({
      root: { value: 30, style: { color: 'red' } },
      track: { style: 'color: blue' },
      indicator: {
        style: (state: { status: string }) => ({
          opacity: state.status === 'complete' ? '1' : '0.5',
        }),
      },
    })
    expect(view.root().style.color).toBe('red')
    expect(view.track().style.color).toBe('blue')
    expect(view.indicator().style.width).toBe('30%')
    expect(view.indicator().style.opacity).toBe('0.5')
    await view.setRoot({ value: 100 })
    expect(view.indicator().style.opacity).toBe('1')
    expect(view.indicator().style.width).toBe('100%')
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
