import { mount, tick, unmount } from 'svelte'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { Input } from '../src/input'

const cleanups: (() => void)[] = []
afterEach(() => cleanups.splice(0).forEach((cleanup) => cleanup()))

async function render(props: Record<string, unknown> = {}) {
  const container = document.createElement('div')
  document.body.append(container)
  const app = mount(Input, { target: container, props })
  cleanups.push(() => {
    unmount(app)
    container.remove()
  })
  await tick()
  return container.firstElementChild as HTMLInputElement
}

function type(input: HTMLInputElement, value: string) {
  input.value = value
  input.dispatchEvent(new Event('input', { bubbles: true }))
}

describe('Svelte Input', () => {
  it('renders an input with the default value', async () => {
    const input = await render({ defaultValue: 'hello' })
    expect(input.tagName).toBe('INPUT')
    expect(input.value).toBe('hello')
  })

  it('calls onValueChange with the typed value', async () => {
    const onValueChange = vi.fn()
    const input = await render({ onValueChange })
    type(input, 'abc')
    await tick()
    expect(onValueChange).toHaveBeenCalledTimes(1)
    expect(onValueChange.mock.calls[0][0]).toBe('abc')
  })

  it('shows the controlled value and restores it when the parent rejects a change', async () => {
    const input = await render({ value: 'fixed', onValueChange: () => {} })
    expect(input.value).toBe('fixed')
    type(input, 'other')
    await tick()
    await tick()
    expect(input.value).toBe('fixed')
  })

  it('disables the input', async () => {
    const input = await render({ disabled: true })
    expect(input.disabled).toBe(true)
    expect(input.hasAttribute('data-disabled')).toBe(true)
  })
})
