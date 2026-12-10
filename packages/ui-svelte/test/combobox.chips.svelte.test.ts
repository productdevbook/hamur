import { mount, tick, unmount } from 'svelte'
import { afterEach, describe, expect, it, vi } from 'vitest'
import ComboboxChipsFixture from './fixtures/ComboboxChipsFixture.svelte'

const cleanups: (() => void)[] = []
afterEach(() => {
  cleanups.splice(0).forEach((cleanup) => cleanup())
})

async function render(props: Record<string, unknown> = {}) {
  const container = document.createElement('div')
  document.body.append(container)
  const app = mount(ComboboxChipsFixture, { target: container, props })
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

function press(element: Element) {
  element.dispatchEvent(
    Object.assign(new MouseEvent('pointerdown', { bubbles: true, button: 0 }), {
      pointerType: 'mouse',
    }),
  )
  element.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, button: 0 }))
  element.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }))
}

describe('Svelte Combobox chips and groups', () => {
  it('renders grouped items labelled by their group label', async () => {
    await render({ rootProps: { defaultOpen: true } })
    await until(() => byId('item-carrot') != null)

    const group = byId('group-Fruits')!
    expect(group.getAttribute('role')).toBe('group')
    expect(group.getAttribute('aria-labelledby')).toBe(byId('label-Fruits')!.id)
    expect(group.contains(byId('item-banana'))).toBe(true)
    expect(byId('group-Vegetables')!.contains(byId('item-carrot'))).toBe(true)
  })

  it('adds a chip for each selected item and removes it with its remove button', async () => {
    const onValueChange = vi.fn()
    await render({ rootProps: { defaultOpen: true, onValueChange } })
    await until(() => byId('item-banana') != null)

    press(byId('item-apple')!)
    press(byId('item-carrot')!)
    await until(() => byId('chip-carrot') != null)
    expect(onValueChange.mock.calls.map((call) => call[0])).toEqual([
      ['apple'],
      ['apple', 'carrot'],
    ])
    expect(byId('chip-apple')!.textContent).toContain('apple')
    expect(byId('item-apple')!.getAttribute('aria-selected')).toBe('true')

    press(byId('remove-apple')!)
    await until(() => byId('chip-apple') == null)
    expect(onValueChange.mock.calls.at(-1)![0]).toEqual(['carrot'])
    expect(onValueChange.mock.calls.at(-1)![1].reason).toBe('chip-remove-press')
    expect(byId('chip-carrot')).not.toBe(null)
  })
})
