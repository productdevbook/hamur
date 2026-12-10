import { createApp, createSSRApp, h, nextTick, ref } from 'vue'
import type { VNode } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ColorPicker } from '../src/color-picker'
import { ColorSwatch } from '../src/color-swatch'

const cleanups: (() => void)[] = []
let logs: { mock: { calls: unknown[][] }; mockRestore(): void }[] = []
beforeEach(() => {
  logs = [vi.spyOn(console, 'error'), vi.spyOn(console, 'warn')]
})
afterEach(() => {
  for (const cleanup of cleanups.splice(0)) cleanup()
  const logged = logs.flatMap((log) => log.mock.calls)
  for (const log of logs) log.mockRestore()
  expect(logged).toEqual([])
})

function mount(render: () => VNode | VNode[]) {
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

const settle = async () => {
  await nextTick()
  await nextTick()
}
const byId = (container: Element, id: string) =>
  container.querySelector(`[data-testid="${id}"]`) as HTMLElement

const swatch = (props: Record<string, unknown> = {}) =>
  h(ColorSwatch.Root, { 'data-testid': 'swatch', ...props })

const render = () => h('div', [swatch({ color: '#6699cc80', locale: 'en-US' })])

describe('ColorSwatch: the idioms of the ColorSwatch before the primitive', () => {
  it('renders a div image named by its color, with the color variables', async () => {
    const container = mount(() => swatch({ color: 'rgb(0 0 255 / 50%)' }))
    await settle()
    const root = byId(container, 'swatch')
    expect(root.tagName).toBe('DIV')
    expect(root.getAttribute('role')).toBe('img')
    expect(root.getAttribute('aria-label')).toMatch(/, 50% transparent$/)
    expect(root.style.getPropertyValue('--color')).toBe('rgb(0 0 255 / 0.5)')
    expect(root.style.getPropertyValue('--color-opaque')).toBe('rgb(0 0 255)')
    expect(root.hasAttribute('data-transparent')).toBe(true)
    expect(root.hasAttribute('data-empty')).toBe(false)
    expect(root.hasAttribute('aria-roledescription')).toBe(false)
  })

  it('is opaque and not transparent for a color with no alpha', async () => {
    const container = mount(() => swatch({ color: '#ff0000' }))
    await settle()
    const root = byId(container, 'swatch')
    expect(root.hasAttribute('data-transparent')).toBe(false)
    expect(root.getAttribute('aria-label')).not.toMatch(/transparent/)
    expect(root.style.getPropertyValue('--color')).toBe('rgb(255 0 0)')
  })

  it('is empty and named "No color" for null, or by labels.noColor', async () => {
    const container = mount(() => [
      swatch({ color: null }),
      h('hr'),
      h(ColorSwatch.Root, { color: null, labels: { noColor: 'None' }, 'data-testid': 'named' }),
    ])
    await settle()
    const root = byId(container, 'swatch')
    expect(root.getAttribute('aria-label')).toBe('No color')
    expect(root.hasAttribute('data-empty')).toBe(true)
    expect(root.style.getPropertyValue('--color')).toBe('transparent')
    expect(byId(container, 'named').getAttribute('aria-label')).toBe('None')
  })

  it('names a color by getColorName, and an unparsable color as no color', async () => {
    const container = mount(() => [
      swatch({ color: '#ff0000', getColorName: () => 'Brand' }),
      h(ColorSwatch.Root, { color: 'nope', 'data-testid': 'bad' }),
    ])
    await settle()
    expect(byId(container, 'swatch').getAttribute('aria-label')).toBe('Brand')
    expect(byId(container, 'bad').hasAttribute('data-empty')).toBe(true)
  })

  it('follows a new color and keeps the name the same for the same parsed color', async () => {
    const color = ref('#ff0000')
    const container = mount(() => swatch({ color: color.value }))
    await settle()
    const root = byId(container, 'swatch')
    const red = root.getAttribute('aria-label')
    color.value = '#0000ff'
    await settle()
    expect(root.getAttribute('aria-label')).not.toBe(red)
    color.value = 'rgb(255 0 0)'
    await settle()
    expect(root.getAttribute('aria-label')).toBe(red)
  })

  it('formats the transparency percentage with the locale', async () => {
    const container = mount(() => swatch({ color: 'rgb(255 0 0 / 0.25)', locale: 'de-DE' }))
    await settle()
    expect(byId(container, 'swatch').getAttribute('aria-label')).toMatch(/, 75\s% transparent$/)
  })

  it('lets aria-label and aria-labelledby win over the description', async () => {
    const container = mount(() => [
      h('span', { id: 'token' }, 'Brand red'),
      swatch({ color: '#ff0000', 'aria-label': 'Danger' }),
      h(ColorSwatch.Root, { color: '#ff0000', 'aria-labelledby': 'token', 'data-testid': 'by' }),
    ])
    await settle()
    expect(byId(container, 'swatch').getAttribute('aria-label')).toBe('Danger')
    expect(byId(container, 'by').hasAttribute('aria-label')).toBe(false)
    expect(byId(container, 'by').getAttribute('aria-labelledby')).toBe('token')
  })

  it("shows the picker's color and name inside ColorPicker.Root, and its own color when given", async () => {
    const container = mount(() =>
      h(
        ColorPicker.Root,
        { 'aria-label': 'Background', defaultValue: '#6699cc', getColorName: () => 'Ocean' },
        () => [
          h(ColorSwatch.Root, { 'data-testid': 'shown' }),
          h(ColorSwatch.Root, { 'data-testid': 'own', color: '#ff0000' }),
          h(ColorPicker.Swatch, { 'data-testid': 'alias' }),
        ],
      ),
    )
    await settle()
    const shown = byId(container, 'shown')
    expect(shown.getAttribute('aria-label')).toBe('Ocean')
    expect(shown.hasAttribute('data-empty')).toBe(false)
    expect(shown.style.getPropertyValue('--color')).not.toBe('')
    const own = byId(container, 'own')
    expect(own.style.getPropertyValue('--color')).toBe('rgb(255 0 0)')
    expect(own.getAttribute('aria-label')).toBe('Ocean')
    expect(byId(container, 'alias').style.getPropertyValue('--color')).toBe(
      shown.style.getPropertyValue('--color'),
    )
  })

  it('is empty inside a ColorPicker.Root with no value', async () => {
    const container = mount(() =>
      h(ColorPicker.Root, { 'aria-label': 'Background' }, () => swatch()),
    )
    await settle()
    expect(byId(container, 'swatch').hasAttribute('data-empty')).toBe(true)
  })

  it('takes class, style, render and ref like any part', async () => {
    const element = ref<{ $el: HTMLElement } | null>(null)
    const container = mount(() => [
      swatch({
        ref: element,
        color: '#ff0000',
        className: ({ empty }: { empty: boolean }) => (empty ? 'empty' : 'filled'),
        style: { opacity: '0.5' },
      }),
      h(ColorSwatch.Root, {
        color: '#ff0000',
        'data-testid': 'rendered',
        render: (props: Record<string, unknown>, state: { empty: boolean }) =>
          h('span', { ...props, 'data-empty-state': String(state.empty) }),
      }),
    ])
    await settle()
    const root = byId(container, 'swatch')
    expect(root.className).toBe('filled')
    expect(root.style.opacity).toBe('0.5')
    expect(root.style.getPropertyValue('--color')).toBe('rgb(255 0 0)')
    expect(element.value?.$el).toBe(root)
    const rendered = byId(container, 'rendered')
    expect(rendered.tagName).toBe('SPAN')
    expect(rendered.getAttribute('role')).toBe('img')
    expect(rendered.getAttribute('data-empty-state')).toBe('false')
  })

  it('takes slot content', async () => {
    const container = mount(() =>
      h(ColorSwatch.Root, { color: '#ff0000', 'data-testid': 'swatch' }, () => 'x'),
    )
    await settle()
    expect(byId(container, 'swatch').textContent).toBe('x')
  })

  it('renders on the server and hydrates without a log', async () => {
    const html = await renderToString(createSSRApp({ render }))
    expect(html).toContain('role="img"')
    expect(html).toContain('data-transparent')
    expect(html).toContain('--color:')
    const container = document.createElement('div')
    container.innerHTML = html
    document.body.append(container)
    const app = createSSRApp({ render })
    app.mount(container)
    cleanups.push(() => (app.unmount(), container.remove()))
    await settle()
    expect(byId(container, 'swatch').getAttribute('role')).toBe('img')
    expect(byId(container, 'swatch').hasAttribute('data-transparent')).toBe(true)
  })
})
