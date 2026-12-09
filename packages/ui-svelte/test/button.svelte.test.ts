import { createRawSnippet, mount, tick, unmount } from 'svelte'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { Button } from '../src/button'
import { isJSDOM } from './upstream/helpers'

const cleanups: (() => void)[] = []
afterEach(() => cleanups.splice(0).forEach((cleanup) => cleanup()))

async function render(props: Record<string, unknown> = {}) {
  const container = document.createElement('div')
  document.body.append(container)
  const children = createRawSnippet(() => ({ render: () => 'Go' }))
  const app = mount(Button, { target: container, props: { children, ...props } })
  cleanups.push(() => {
    unmount(app)
    container.remove()
  })
  await tick()
  return container.firstElementChild as HTMLElement
}

describe('Svelte Button', () => {
  // jsdom's CSSOM orders a shorthand set through `cssText` after the longhands.
  it.skipIf(isJSDOM)(
    'writes a style object as the browser serializes React-style property writes',
    async () => {
      const style = { border: 0, padding: 0, WebkitUserSelect: 'none', userSelect: 'none' }
      // React assigns each property on `element.style`; the attribute is the browser's serialization.
      const reference = document.createElement('span')
      reference.style.border = '0'
      reference.style.padding = '0'
      reference.style.setProperty('-webkit-user-select', 'none')
      reference.style.userSelect = 'none'
      const button = await render({ style })
      expect(button.getAttribute('style')).toBe(reference.getAttribute('style'))
    },
  )

  it('renders a native button', async () => {
    const button = await render()
    expect(button.tagName).toBe('BUTTON')
    expect(button.getAttribute('type')).toBe('button')
    expect(button.hasAttribute('disabled')).toBe(false)
  })

  it('does not call onclick when disabled', async () => {
    const onclick = vi.fn()
    const button = await render({ disabled: true, onclick })
    expect(button.hasAttribute('disabled')).toBe(true)
    expect(button.hasAttribute('data-disabled')).toBe(true)
    button.click()
    await tick()
    expect(onclick).not.toHaveBeenCalled()
  })

  it('stays focusable but inert with focusableWhenDisabled', async () => {
    const onclick = vi.fn()
    const button = await render({ disabled: true, focusableWhenDisabled: true, onclick })
    expect(button.hasAttribute('disabled')).toBe(false)
    expect(button.getAttribute('aria-disabled')).toBe('true')
    expect(button.hasAttribute('data-disabled')).toBe(true)
    button.click()
    await tick()
    expect(onclick).not.toHaveBeenCalled()
  })

  it('marks a disabled non-native button aria-disabled and out of the tab order', async () => {
    const button = await render({ nativeButton: false, disabled: true })
    expect(button.getAttribute('aria-disabled')).toBe('true')
    expect(button.getAttribute('tabindex')).toBe('-1')
  })
})
