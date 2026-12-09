import { createRawSnippet, mount, tick, unmount } from 'svelte'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { Toggle } from '../src/toggle'
import ToggleGroupFixture from './fixtures/ToggleGroupFixture.svelte'

const cleanups: (() => void)[] = []
afterEach(() => cleanups.splice(0).forEach((cleanup) => cleanup()))

function renderComponent(component: any, props: Record<string, unknown> = {}) {
  const container = document.createElement('div')
  document.body.append(container)
  const app = mount(component, { target: container, props })
  cleanups.push(() => {
    unmount(app)
    container.remove()
  })
  return container
}

async function render(props: Record<string, unknown> = {}) {
  const children = createRawSnippet(() => ({ render: () => 'Bold' }))
  const container = renderComponent(Toggle, { children, ...props })
  await tick()
  return container.firstElementChild as HTMLElement
}

describe('Svelte Toggle', () => {
  it('renders an unpressed button', async () => {
    const button = await render()
    expect(button.tagName).toBe('BUTTON')
    expect(button.getAttribute('aria-pressed')).toBe('false')
    expect(button.hasAttribute('data-pressed')).toBe(false)
  })

  it('toggles when uncontrolled and reports the change', async () => {
    const onPressedChange = vi.fn()
    const button = await render({ onPressedChange })
    button.click()
    await tick()
    expect(button.getAttribute('aria-pressed')).toBe('true')
    expect(button.hasAttribute('data-pressed')).toBe(true)
    expect(onPressedChange.mock.calls[0][0]).toBe(true)
  })

  it('keeps a controlled value and honors cancel()', async () => {
    const controlled = await render({ pressed: false, onPressedChange: vi.fn() })
    controlled.click()
    await tick()
    expect(controlled.getAttribute('aria-pressed')).toBe('false')

    const canceled = await render({
      defaultPressed: false,
      onPressedChange: (_: boolean, details: { cancel(): void }) => details.cancel(),
    })
    canceled.click()
    await tick()
    expect(canceled.getAttribute('aria-pressed')).toBe('false')
  })

  it('ignores clicks when disabled', async () => {
    const onPressedChange = vi.fn()
    const button = await render({ disabled: true, onPressedChange })
    expect(button.hasAttribute('disabled')).toBe(true)
    expect(button.hasAttribute('data-disabled')).toBe(true)
    button.click()
    await tick()
    expect(onPressedChange).not.toHaveBeenCalled()
    expect(button.getAttribute('aria-pressed')).toBe('false')
  })

  it('reads and writes its pressed state through a toggle group', async () => {
    const onGroupChange = vi.fn()
    const container = renderComponent(ToggleGroupFixture, { initial: ['two'], onGroupChange })
    await tick()
    const [one, two] = Array.from(container.querySelectorAll('button'))
    expect(one.getAttribute('aria-pressed')).toBe('false')
    expect(two.getAttribute('aria-pressed')).toBe('true')
    one.click()
    await tick()
    expect(onGroupChange).toHaveBeenCalledWith(['two', 'one'])
    expect(one.getAttribute('aria-pressed')).toBe('true')
  })

  it('does not change the group value when onPressedChange cancels', async () => {
    const onGroupChange = vi.fn()
    const container = renderComponent(ToggleGroupFixture, { onGroupChange, cancel: true })
    await tick()
    const [one] = Array.from(container.querySelectorAll('button'))
    one.click()
    await tick()
    expect(onGroupChange).not.toHaveBeenCalled()
    expect(one.getAttribute('aria-pressed')).toBe('false')
  })
})
