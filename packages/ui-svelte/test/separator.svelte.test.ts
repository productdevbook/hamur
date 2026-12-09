import { mount, tick, unmount } from 'svelte'
import { afterEach, describe, expect, it } from 'vitest'
import { Separator } from '../src/separator'

const cleanups: (() => void)[] = []
afterEach(() => cleanups.splice(0).forEach((cleanup) => cleanup()))

async function render(props: Record<string, unknown> = {}) {
  const container = document.createElement('div')
  document.body.append(container)
  const app = mount(Separator, { target: container, props })
  cleanups.push(() => {
    unmount(app)
    container.remove()
  })
  await tick()
  return container.firstElementChild as HTMLElement
}

describe('Svelte Separator', () => {
  it('renders a horizontal separator by default', async () => {
    const separator = await render()
    expect(separator.tagName).toBe('DIV')
    expect(separator.getAttribute('role')).toBe('separator')
    expect(separator.getAttribute('aria-orientation')).toBe('horizontal')
    expect(separator.getAttribute('data-orientation')).toBe('horizontal')
  })

  it('follows the orientation prop', async () => {
    const separator = await render({ orientation: 'vertical' })
    expect(separator.getAttribute('aria-orientation')).toBe('vertical')
    expect(separator.getAttribute('data-orientation')).toBe('vertical')
  })
})
