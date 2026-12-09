import { mount, tick, unmount } from 'svelte'
import { afterEach, describe, expect, it, vi } from 'vitest'
import ProgressFixture from './fixtures/ProgressFixture.svelte'

const cleanups: (() => void)[] = []
afterEach(() => cleanups.splice(0).forEach((cleanup) => cleanup()))

async function render(props: Record<string, unknown> = {}) {
  const container = document.createElement('div')
  document.body.append(container)
  const current = $state({ ...props })
  const app = mount(ProgressFixture, { target: container, props: current })
  cleanups.push(() => {
    unmount(app)
    container.remove()
  })
  await tick()
  const get = (id: string) => container.querySelector(`[data-testid=${id}]`) as HTMLElement
  return {
    root: get('root'),
    label: () => get('label'),
    track: get('track'),
    indicator: get('indicator'),
    value: get('value'),
    update: async (next: Record<string, unknown>) => {
      Object.assign(current, next)
      await tick()
    },
  }
}

describe('Svelte Progress', () => {
  it('renders the progressbar semantics and the NVDA text', async () => {
    const view = await render({ value: 30 })
    expect(view.root.getAttribute('role')).toBe('progressbar')
    expect(view.root.getAttribute('aria-valuenow')).toBe('30')
    expect(view.root.getAttribute('aria-valuemin')).toBe('0')
    expect(view.root.getAttribute('aria-valuemax')).toBe('100')
    expect(view.root.getAttribute('aria-valuetext')).toBe(
      (0.3).toLocaleString(undefined, { style: 'percent' }),
    )
    expect(view.root.hasAttribute('data-progressing')).toBe(true)
    const hidden = view.root.lastElementChild as HTMLElement
    expect(hidden.getAttribute('role')).toBe('presentation')
    expect(hidden.textContent).toBe('x')
    expect(view.indicator.style.width).toBe('30%')
  })

  it('links the label through aria-labelledby and unlinks it on unmount', async () => {
    const view = await render({ value: 30 })
    const id = view.label().getAttribute('id')
    expect(id).toBeTruthy()
    expect(view.root.getAttribute('aria-labelledby')).toBe(id)
    await view.update({ withLabel: false })
    expect(view.root.hasAttribute('aria-labelledby')).toBe(false)
  })

  it('is indeterminate without a value and renders no value text', async () => {
    const view = await render({ value: null })
    expect(view.root.hasAttribute('data-indeterminate')).toBe(true)
    expect(view.root.hasAttribute('aria-valuenow')).toBe(false)
    expect(view.root.getAttribute('aria-valuetext')).toBe('indeterminate progress')
    expect(view.value.textContent).toBe('')
    expect(view.indicator.style.width).toBe('')
  })

  it('completes at the maximum', async () => {
    const view = await render({ value: 100 })
    expect(view.root.hasAttribute('data-complete')).toBe(true)
    expect(view.value.textContent).toBe((1).toLocaleString(undefined, { style: 'percent' }))
  })

  it('formats with the given locale and options', async () => {
    const format = { style: 'currency', currency: 'USD' } as const
    const view = await render({ value: 30, format, locale: 'de-DE' })
    expect(view.value.textContent).toBe(new Intl.NumberFormat('de-DE', format).format(30))
  })

  it('passes the formatted and raw values to the value snippet and getAriaValueText', async () => {
    const getAriaValueText = vi.fn((formatted: string) => `${formatted} done`)
    const view = await render({ value: 30, withValueSnippet: true, getAriaValueText })
    const formatted = (0.3).toLocaleString(undefined, { style: 'percent' })
    expect(view.value.textContent?.trim()).toBe(`${formatted}|30`)
    expect(getAriaValueText).toHaveBeenLastCalledWith(formatted, 30)
    expect(view.root.getAttribute('aria-valuetext')).toBe(`${formatted} done`)
    await view.update({ value: null })
    expect(view.value.textContent?.trim()).toBe('indeterminate|')
  })
})
