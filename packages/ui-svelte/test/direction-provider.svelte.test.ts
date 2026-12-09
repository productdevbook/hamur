import { mount, tick, unmount } from 'svelte'
import { afterEach, describe, expect, it } from 'vitest'
import DirectionFixture from './fixtures/DirectionFixture.svelte'
import ProviderIdFixture from './fixtures/ProviderIdFixture.svelte'

const cleanups: (() => void)[] = []
afterEach(() => cleanups.splice(0).forEach((cleanup) => cleanup()))

async function render(props: Record<string, unknown> = {}) {
  const container = document.createElement('div')
  document.body.append(container)
  const current = $state({ ...props })
  const app = mount(DirectionFixture, { target: container, props: current })
  cleanups.push(() => {
    unmount(app)
    container.remove()
  })
  await tick()
  return {
    text: (id: string) => container.querySelector(`[data-testid=${id}]`)?.textContent,
    update: async (next: Record<string, unknown>) => {
      Object.assign(current, next)
      await tick()
    },
  }
}

describe('Svelte DirectionProvider', () => {
  it('defaults useDirection to ltr outside a provider', async () => {
    const view = await render({ outside: true })
    expect(view.text('outside')).toBe('ltr')
  })

  it('falls back to ltr when the provider sets no direction', async () => {
    const view = await render({})
    expect(view.text('outer')).toBe('ltr')
  })

  it('provides the configured direction and follows it', async () => {
    const view = await render({ direction: 'rtl' })
    expect(view.text('outer')).toBe('rtl')

    await view.update({ direction: 'ltr' })
    expect(view.text('outer')).toBe('ltr')
  })

  it('lets the nearest provider win', async () => {
    const view = await render({ direction: 'rtl', inner: 'ltr' })
    expect(view.text('outer')).toBe('rtl')
    expect(view.text('inner')).toBe('ltr')
  })
})

async function markup(wrapped: boolean) {
  const container = document.createElement('div')
  document.body.append(container)
  const app = mount(ProviderIdFixture, { target: container, props: { wrapped } })
  cleanups.push(() => {
    unmount(app)
    container.remove()
  })
  await tick()
  return container.innerHTML
}

const strip = (html: string) => html.replaceAll('<!---->', '')

describe('Svelte providers on the primitive', () => {
  it('renders no element and leaves the ids below as they are without the providers', async () => {
    const bare = await markup(false)
    const wrapped = await markup(true)
    // The counter of `$props.id()` is the document's: the second mount's probe is the next id.
    expect(strip(bare)).toBe('<span data-testid="probe" id="c1">Text</span>')
    expect(strip(wrapped)).toBe('<span data-testid="probe" id="c2">Text</span>')
  })
})
