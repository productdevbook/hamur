import { mount, tick, unmount } from 'svelte'
import { afterEach, describe, expect, it, vi } from 'vitest'
import MeterFixture from './fixtures/MeterFixture.svelte'

const cleanups: (() => void)[] = []
afterEach(() => cleanups.splice(0).forEach((cleanup) => cleanup()))

async function render(props: Record<string, unknown> = {}) {
  const container = document.createElement('div')
  document.body.append(container)
  const current = $state({ ...props })
  const app = mount(MeterFixture, { target: container, props: current })
  cleanups.push(() => {
    unmount(app)
    container.remove()
  })
  await tick()
  const get = (id: string) => container.querySelector(`[data-testid=${id}]`) as HTMLElement
  return {
    root: get('root'),
    label: () => get('label'),
    indicator: get('indicator'),
    value: get('value'),
    update: async (next: Record<string, unknown>) => {
      Object.assign(current, next)
      await tick()
    },
  }
}

const percent = (fraction: number) => fraction.toLocaleString(undefined, { style: 'percent' })

describe('Svelte Meter', () => {
  it('renders the meter semantics and the NVDA text', async () => {
    const view = await render({ value: 30 })
    expect(view.root.getAttribute('role')).toBe('meter')
    expect(view.root.getAttribute('aria-valuenow')).toBe('30')
    expect(view.root.getAttribute('aria-valuemin')).toBe('0')
    expect(view.root.getAttribute('aria-valuemax')).toBe('100')
    expect(view.root.getAttribute('aria-valuetext')).toBe(percent(0.3))
    const hidden = view.root.lastElementChild as HTMLElement
    expect(hidden.getAttribute('role')).toBe('presentation')
    expect(hidden.textContent).toBe('x')
    expect(view.indicator.style.width).toBe('30%')
  })

  it('clamps the value to the range', async () => {
    const view = await render({ value: 150 })
    expect(view.root.getAttribute('aria-valuenow')).toBe('100')
    expect(view.indicator.style.width).toBe('100%')
    await view.update({ value: -5 })
    expect(view.root.getAttribute('aria-valuenow')).toBe('0')
    expect(view.indicator.style.width).toBe('0%')
  })

  it('links the label through aria-labelledby and unlinks it on unmount', async () => {
    const view = await render()
    const id = view.label().getAttribute('id')
    expect(id).toBeTruthy()
    expect(view.root.getAttribute('aria-labelledby')).toBe(id)
    await view.update({ withLabel: false })
    expect(view.root.hasAttribute('aria-labelledby')).toBe(false)
  })

  it('formats with the given locale and options', async () => {
    const format = { style: 'currency', currency: 'USD' } as const
    const view = await render({ value: 30, format, locale: 'de-DE' })
    expect(view.value.textContent).toBe(new Intl.NumberFormat('de-DE', format).format(30))
  })

  it('passes the formatted and raw values to the value snippet and getAriaValueText', async () => {
    const getAriaValueText = vi.fn((formatted: string) => `${formatted} used`)
    const view = await render({ value: 30, withValueSnippet: true, getAriaValueText })
    expect(view.value.textContent?.trim()).toBe(`${percent(0.3)}|30`)
    expect(getAriaValueText).toHaveBeenLastCalledWith(percent(0.3), 30)
    expect(view.root.getAttribute('aria-valuetext')).toBe(`${percent(0.3)} used`)
    await view.update({ value: 60 })
    expect(view.value.textContent?.trim()).toBe(`${percent(0.6)}|60`)
  })
})
