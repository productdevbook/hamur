import { mount, tick, unmount } from 'svelte'
import { afterEach, describe, expect, it } from 'vitest'
import CSPFixture from './fixtures/CSPFixture.svelte'

const cleanups: (() => void)[] = []
afterEach(() => cleanups.splice(0).forEach((cleanup) => cleanup()))

async function render(props: Record<string, unknown> = {}) {
  const container = document.createElement('div')
  document.body.append(container)
  const current = $state({ ...props })
  const app = mount(CSPFixture, { target: container, props: current })
  cleanups.push(() => {
    unmount(app)
    container.remove()
  })
  await tick()
  // Upstream's `queryDisableScrollbarStyle`, one per fixture part.
  const style = (part: string) =>
    Array.from(container.querySelectorAll('style')).find((element) =>
      element.textContent?.includes(`.base-ui-disable-scrollbar > .${part}`),
    ) ?? null
  return {
    style,
    update: async (next: Record<string, unknown>) => {
      Object.assign(current, next)
      await tick()
    },
  }
}

describe('Svelte CSPProvider', () => {
  it('does not render inline style tags when disableStyleElements is true', async () => {
    const view = await render({ disableStyleElements: true })
    expect(view.style('outer')).toBeNull()
  })

  it('applies nonce to inline style tags', async () => {
    const view = await render({ nonce: 'test-nonce' })
    const style = view.style('outer')
    expect(style).not.toBeNull()
    expect(style).toHaveProperty('nonce', 'test-nonce')
    expect(style?.getAttribute('nonce')).toBe('test-nonce')
  })

  it('renders inline style tags by default, without a nonce', async () => {
    const view = await render()
    const style = view.style('outer')
    expect(style).not.toBeNull()
    expect(style?.hasAttribute('nonce')).toBe(false)
  })

  it('renders inline style tags outside a provider', async () => {
    const view = await render({ outside: true })
    const style = view.style('outside')
    expect(style).not.toBeNull()
    expect(style?.hasAttribute('nonce')).toBe(false)
  })

  it('follows the provider props', async () => {
    const view = await render({ nonce: 'a' })
    expect(view.style('outer')?.getAttribute('nonce')).toBe('a')

    await view.update({ nonce: 'b' })
    expect(view.style('outer')?.getAttribute('nonce')).toBe('b')

    await view.update({ disableStyleElements: true })
    expect(view.style('outer')).toBeNull()

    await view.update({ disableStyleElements: false })
    expect(view.style('outer')).not.toBeNull()
  })

  it('replaces the outer configuration with the inner one instead of merging', async () => {
    const view = await render({ nonce: 'outer-nonce', inner: { disableStyleElements: false } })
    expect(view.style('outer')?.getAttribute('nonce')).toBe('outer-nonce')
    // The inner provider sets no nonce: the outer one is not inherited.
    const inner = view.style('inner')
    expect(inner).not.toBeNull()
    expect(inner?.hasAttribute('nonce')).toBe(false)
  })

  it('lets an inner provider re-enable the style elements an outer one disabled', async () => {
    const view = await render({ disableStyleElements: true, inner: { nonce: 'inner-nonce' } })
    expect(view.style('outer')).toBeNull()
    expect(view.style('inner')?.getAttribute('nonce')).toBe('inner-nonce')
  })
})
