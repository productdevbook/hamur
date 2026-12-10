import { flushSync, mount, tick, unmount } from 'svelte'
import { afterEach, describe, expect, it, vi } from 'vitest'
import ColorSwatchAuditFixture from './fixtures/ColorSwatchAuditFixture.svelte'

const errors: unknown[][] = []
vi.spyOn(console, 'error').mockImplementation((...args) => void errors.push(args))
vi.spyOn(console, 'warn').mockImplementation((...args) => void errors.push(args))
const apps: Record<string, any>[] = []
afterEach(() => {
  for (const app of apps.splice(0)) unmount(app)
  document.body.innerHTML = ''
  expect(errors.splice(0)).toEqual([])
})

async function settle() {
  await tick()
  await tick()
  await new Promise((resolve) => setTimeout(resolve, 0))
  await tick()
}

async function render(props: Record<string, any> = {}) {
  const container = document.createElement('div')
  document.body.append(container)
  const current = $state<Record<string, any>>({ ref: null, ...props })
  apps.push(mount(ColorSwatchAuditFixture, { target: container, props: current }))
  flushSync()
  await settle()
  return {
    container,
    current,
    swatch: () => container.querySelector<HTMLElement>('[data-testid=swatch]')!,
    async update(next: Record<string, any>) {
      Object.assign(current, next)
      await settle()
    },
  }
}

describe('ColorSwatch: structure', () => {
  it('renders an image named by the color, with --color and --color-opaque', async () => {
    const view = await render({ swatch: { color: '#ff0000' } })
    const swatch = view.swatch()
    expect(swatch.tagName).toBe('DIV')
    expect(swatch.getAttribute('role')).toBe('img')
    expect(swatch.getAttribute('aria-label')).toBeTruthy()
    expect(swatch.style.getPropertyValue('--color')).not.toBe('')
    expect(swatch.style.getPropertyValue('--color-opaque')).not.toBe('')
    expect(swatch.hasAttribute('data-empty')).toBe(false)
    expect(swatch.hasAttribute('data-transparent')).toBe(false)
  })

  it('marks no color and a transparent color', async () => {
    const empty = await render({ swatch: { color: null } })
    expect(empty.swatch().hasAttribute('data-empty')).toBe(true)
    const faded = await render({ swatch: { color: 'rgb(0 0 255 / 50%)' } })
    expect(faded.swatch().hasAttribute('data-transparent')).toBe(true)
    expect(faded.swatch().getAttribute('aria-label')).toContain('50')
  })

  it('follows the color, and names it by getColorName and labels', async () => {
    const view = await render({ swatch: { color: '#ff0000' } })
    const first = view.swatch().getAttribute('aria-label')
    await view.update({ swatch: { color: '#0000ff' } })
    expect(view.swatch().getAttribute('aria-label')).not.toBe(first)
    await view.update({ swatch: { color: '#0000ff', getColorName: () => 'Blueish' } })
    expect(view.swatch().getAttribute('aria-label')).toBe('Blueish')
    const labelled = await render({ swatch: { color: null, labels: { noColor: 'Nothing' } } })
    expect(labelled.swatch().getAttribute('aria-label')).toBe('Nothing')
  })

  it('formats the transparency by the locale', async () => {
    const view = await render({ swatch: { color: 'rgb(0 0 255 / 50%)', locale: 'ar-EG' } })
    expect(view.swatch().getAttribute('aria-label')).toContain(
      new Intl.NumberFormat('ar-EG', { style: 'percent' }).format(0.5),
    )
  })

  it('is named by the author aria-label or aria-labelledby, not by the color', async () => {
    const label = await render({ swatch: { color: '#ff0000', 'aria-label': 'Brand' } })
    expect(label.swatch().getAttribute('aria-label')).toBe('Brand')
    const labelledby = await render({ swatch: { color: '#ff0000', 'aria-labelledby': 'someone' } })
    expect(labelledby.swatch().getAttribute('aria-labelledby')).toBe('someone')
    expect(labelledby.swatch().hasAttribute('aria-label')).toBe(false)
  })

  it('shows the picker color, unless a color is given, and follows it', async () => {
    const view = await render({ variant: 'picker' })
    const label = view.swatch().getAttribute('aria-label')
    expect(label).toBeTruthy()
    expect(view.swatch().style.getPropertyValue('--color')).not.toBe('')
    const own = await render({ variant: 'picker', swatch: { color: '#ff0000' } })
    expect(own.swatch().getAttribute('aria-label')).not.toBe(label)
    const alias = await render({ variant: 'picker-swatch' })
    expect(alias.swatch().getAttribute('aria-label')).toBe(label)
  })
})

describe('ColorSwatch: parts', () => {
  it('binds ref, and passes attributes, children and handlers on', async () => {
    const onclick = vi.fn()
    const onClick = vi.fn()
    const view = await render({ swatch: { color: '#ff0000', 'data-extra': 'x', onclick } })
    expect(view.current.ref).toBe(view.swatch())
    expect(view.swatch().getAttribute('data-extra')).toBe('x')
    view.swatch().click()
    expect(onclick).toHaveBeenCalledTimes(1)
    const camel = await render({ swatch: { color: '#ff0000', onClick } })
    camel.swatch().click()
    expect(onClick).toHaveBeenCalledTimes(1)
    const kids = await render({ variant: 'children', swatch: { color: '#ff0000' } })
    expect(kids.swatch().querySelector('[data-testid=child]')!.textContent).toBe('child')
  })

  it('passes the state to class, style and a render snippet', async () => {
    const view = await render({
      swatch: {
        color: null,
        class: (state: any) => (state.empty ? 'none' : 'some'),
        style: (state: any) => ({ opacity: state.empty ? '0.5' : '1' }),
      },
    })
    expect(view.swatch().className).toBe('none')
    expect(view.swatch().style.opacity).toBe('0.5')
    const rendered = await render({ renderSwatch: true, swatch: { color: 'rgb(0 0 255 / 50%)' } })
    expect(rendered.swatch().tagName).toBe('I')
    expect(rendered.swatch().getAttribute('data-rendered')).toBe('false-true')
    expect(rendered.swatch().getAttribute('role')).toBe('img')
  })
})
