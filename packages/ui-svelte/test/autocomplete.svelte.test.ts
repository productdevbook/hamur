import { mount, tick, unmount } from 'svelte'
import { afterEach, describe, expect, it, vi } from 'vitest'
import AutocompleteFixture from './fixtures/AutocompleteFixture.svelte'

const cleanups: (() => void)[] = []
afterEach(() => {
  cleanups.splice(0).forEach((cleanup) => cleanup())
})

async function render(props: Record<string, unknown> = {}) {
  const container = document.createElement('div')
  document.body.append(container)
  const app = mount(AutocompleteFixture, { target: container, props })
  cleanups.push(() => {
    unmount(app)
    container.remove()
  })
  await settle()
  return container
}

const settle = async () => {
  await tick()
  await tick()
  await new Promise((resolve) => setTimeout(resolve, 0))
}

/** Polls until `condition` holds. */
async function until(condition: () => boolean) {
  for (let attempt = 0; attempt < 100 && !condition(); attempt += 1) {
    await new Promise((resolve) => setTimeout(resolve, 10))
  }
}

const byId = (id: string) => document.querySelector(`[data-testid="${id}"]`) as HTMLElement | null
const input = () => byId('input') as HTMLInputElement

function type(text: string) {
  const element = input()
  element.focus()
  element.value = text
  element.dispatchEvent(
    new InputEvent('input', { bubbles: true, data: text, inputType: 'insertText' }),
  )
}

const keyDown = (key: string) =>
  input().dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }))

describe('Svelte Autocomplete', () => {
  it('filters the items by the typed value and reports it', async () => {
    const onValueChange = vi.fn()
    await render({ rootProps: { onValueChange } })

    type('ap')
    await until(() => byId('item-apricot') != null)
    expect(byId('item-apple')).not.toBe(null)
    expect(byId('item-banana')).toBe(null)
    expect(onValueChange.mock.calls[0][0]).toBe('ap')
    expect(byId('value')!.textContent).toBe('ap')
  })

  it('does not open on an input press by default', async () => {
    await render()
    const element = input()
    element.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, button: 0 }))
    element.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }))
    await settle()
    expect(element.getAttribute('aria-expanded')).toBe('false')
  })

  it('shows the highlighted item inline with `mode="both"` and keeps the typed query', async () => {
    const onValueChange = vi.fn()
    await render({ rootProps: { mode: 'both', onValueChange } })

    type('ap')
    await until(() => byId('item-apricot') != null)
    keyDown('ArrowDown')
    await until(() => input().value === 'apple')
    expect(input().value).toBe('apple')
    // The inline completion does not change the value, so the list keeps the typed filter.
    expect(onValueChange.mock.calls.at(-1)![0]).toBe('ap')
    expect(byId('item-apricot')).not.toBe(null)

    keyDown('ArrowDown')
    await until(() => input().value === 'apricot')
    expect(input().value).toBe('apricot')
  })
})
