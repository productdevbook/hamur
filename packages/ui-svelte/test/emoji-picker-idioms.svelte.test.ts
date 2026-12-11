import { flushSync, mount, tick, unmount } from 'svelte'
import { afterEach, describe, expect, it, vi } from 'vitest'
import EmojiPickerFixture from './fixtures/EmojiPickerFixture.svelte'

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
  await new Promise((resolve) => setTimeout(resolve, 30))
  await tick()
}

async function render(props: Record<string, any> = {}) {
  const container = document.createElement('div')
  document.body.append(container)
  apps.push(mount(EmojiPickerFixture, { target: container, props }))
  flushSync()
  await settle()
  return container
}

const cellNamed = (container: Element, name: string) =>
  [...container.querySelectorAll<HTMLElement>('[role="gridcell"]')].find(
    (cell) => cell.getAttribute('aria-label') === name,
  )!

describe('EmojiPicker in Svelte', () => {
  it('renders the grid from the data with one-based indices and a status region', async () => {
    const container = await render()
    const list = container.querySelector('[data-testid="list"]')!
    expect(list.getAttribute('role')).toBe('grid')
    expect(list.getAttribute('aria-colcount')).toBe('5')
    expect(list.querySelectorAll('[role="rowgroup"]')).toHaveLength(5)
    const cells = list.querySelectorAll('[role="gridcell"]')
    expect(cells[0]!.getAttribute('aria-label')).toBe('grinning face')
    expect(cells[0]!.getAttribute('aria-colindex')).toBe('1')
    expect(container.querySelector('[role="status"]')).not.toBeNull()
    expect(container.querySelectorAll('[role="gridcell"][tabindex="0"]')).toHaveLength(1)
  })

  it('calls onEmojiSelect and updates the bindable value when a selectable emoji is chosen', async () => {
    const onEmojiSelect = vi.fn()
    const onValueChange = vi.fn()
    const container = await render({ selectable: true, onEmojiSelect, onValueChange })
    const pizza = cellNamed(container, 'pizza')
    pizza.click()
    await settle()
    expect(onEmojiSelect.mock.calls[0]![0]).toMatchObject({ emoji: '🍕', name: 'pizza' })
    expect(onValueChange.mock.calls[0]![0]).toBe('🍕')
    expect(cellNamed(container, 'pizza').getAttribute('aria-selected')).toBe('true')
  })

  it('filters by the search and moves into the grid with Down', async () => {
    const container = await render()
    const search = container.querySelector('[data-testid="search"]') as HTMLInputElement
    search.focus()
    search.value = 'pizza'
    search.dispatchEvent(new InputEvent('input', { bubbles: true }))
    await settle()
    expect(container.querySelectorAll('[role="gridcell"]')).toHaveLength(1)
    expect(container.querySelector('[role="status"]')!.textContent).toBe('1 emoji found')
    search.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true }),
    )
    await settle()
    expect(document.activeElement).toBe(container.querySelector('[role="gridcell"]'))
  })

  it('renders its own groups, rows and items from the List children snippet', async () => {
    const container = await render({ custom: true })
    expect(container.querySelector('[data-group="smileys"][aria-hidden="true"]')!.textContent).toBe(
      '# Smileys',
    )
    expect(container.querySelector('[role="gridcell"]')!.textContent).toBe('grinning face')
  })

  it('takes aria-label from the author on the search and the skin tone items', async () => {
    const container = await render()
    const tone = container.querySelector('[data-testid="tone-dark"]')!
    expect(tone.getAttribute('aria-label')).toBe('Dark')
    expect(tone.getAttribute('role')).toBe('radio')
  })
})
