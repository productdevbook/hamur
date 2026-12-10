import { createApp, createSSRApp, h, nextTick, ref } from 'vue'
import type { VNode } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { emojiFixture } from '../../ui-core/test/emoji-picker-fixture'
import { EmojiPicker } from '../src/emoji-picker'

const cleanups: (() => void)[] = []
let logs: { mock: { calls: unknown[][] }; mockRestore(): void }[] = []
beforeEach(() => {
  logs = [vi.spyOn(console, 'error'), vi.spyOn(console, 'warn')]
})
afterEach(() => {
  for (const cleanup of cleanups.splice(0)) cleanup()
  const logged = logs.flatMap((log) => log.mock.calls)
  for (const log of logs) log.mockRestore()
  expect(logged).toEqual([])
})

function mount(render: () => VNode | VNode[]) {
  const container = document.createElement('div')
  document.body.append(container)
  const app = createApp({ render })
  app.mount(container)
  cleanups.push(() => {
    app.unmount()
    container.remove()
  })
  return container
}

const settle = async () => {
  await nextTick()
  await nextTick()
  await new Promise((resolve) => setTimeout(resolve, 0))
}

const picker = (props: Record<string, unknown> = {}) =>
  h(EmojiPicker.Root, { data: emojiFixture, emojiVersion: 15, columns: 5, virtualized: false, ...props }, () => [
    h(EmojiPicker.Search, { 'data-testid': 'search' }),
    h(EmojiPicker.Viewport, null, () => [
      h(EmojiPicker.Loading, null, () => 'Loading'),
      h(EmojiPicker.Empty, { 'data-testid': 'empty' }, () => 'No results'),
      h(EmojiPicker.List, { 'data-testid': 'list' }),
    ]),
    h(EmojiPicker.SkinTone, null, () =>
      ['none', 'light', 'medium', 'dark'].map((value) =>
        h(EmojiPicker.SkinToneItem, { key: value, value, 'data-testid': `tone-${value}` }),
      ),
    ),
  ])

const key = (element: Element, name: string, init: KeyboardEventInit = {}) =>
  element.dispatchEvent(
    new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true, ...init }),
  )

describe('EmojiPicker in Vue', () => {
  it('renders the grid from the data with one-based indices and a status region', async () => {
    const container = mount(() => picker())
    await settle()
    const list = container.querySelector('[data-testid="list"]')!
    expect(list.getAttribute('role')).toBe('grid')
    expect(list.getAttribute('aria-colcount')).toBe('5')
    expect(list.querySelectorAll('[role="rowgroup"]')).toHaveLength(5)
    const cells = list.querySelectorAll('[role="gridcell"]')
    expect(cells[0]!.getAttribute('aria-label')).toBe('grinning face')
    expect(cells[0]!.getAttribute('aria-colindex')).toBe('1')
    expect(container.querySelector('[role="status"]')).not.toBeNull()
    expect(container.querySelectorAll('[tabindex="0"][role="gridcell"]')).toHaveLength(1)
  })

  it('emits emojiSelect with the emoji and the value with update:value', async () => {
    const select = vi.fn()
    const value = ref<string | null>(null)
    const container = mount(() =>
      picker({
        selectable: true,
        value: value.value,
        onEmojiSelect: select,
        'onUpdate:value': (next: string) => (value.value = next),
      }),
    )
    await settle()
    const pizza = [...container.querySelectorAll('[role="gridcell"]')].find(
      (cell) => cell.getAttribute('aria-label') === 'pizza',
    ) as HTMLElement
    pizza.click()
    await settle()
    expect(select).toHaveBeenCalledTimes(1)
    expect(select.mock.calls[0]![0]).toMatchObject({ emoji: '🍕', name: 'pizza' })
    expect(value.value).toBe('🍕')
    expect(pizza.getAttribute('aria-selected')).toBe('true')
  })

  it('filters by the search and moves into the grid with Down', async () => {
    const container = mount(() => picker())
    await settle()
    const search = container.querySelector('[data-testid="search"]') as HTMLInputElement
    search.focus()
    search.value = 'pizza'
    search.dispatchEvent(new InputEvent('input', { bubbles: true }))
    await settle()
    expect(container.querySelectorAll('[role="gridcell"]')).toHaveLength(1)
    expect(container.querySelector('[role="status"]')!.textContent).toBe('1 emoji found')
    key(search, 'ArrowDown')
    await settle()
    expect(document.activeElement).toBe(container.querySelector('[role="gridcell"]'))
  })

  it('renders its own groups, rows and items from the list slot', async () => {
    const container = mount(() =>
      h(EmojiPicker.Root, { data: emojiFixture, emojiVersion: 15, columns: 5 }, () => [
        h(EmojiPicker.List, null, {
          default: ({ groups }: { groups: any[] }) =>
            groups.map((group) =>
              h(EmojiPicker.Group, { key: group.id, group }, () => [
                h(EmojiPicker.GroupLabel, { group }, () => `# ${group.label}`),
                ...group.rows.map((row: any) =>
                  h(EmojiPicker.Row, { key: row.index, row }, () =>
                    row.cells.map((cell: any) =>
                      h(EmojiPicker.Item, { key: cell.key, cell }, () => cell.name),
                    ),
                  ),
                ),
              ]),
            ),
        }),
      ]),
    )
    await settle()
    expect(container.querySelector('[data-group="smileys"][aria-hidden="true"]')!.textContent).toBe(
      '# Smileys',
    )
    expect(container.querySelector('[role="gridcell"]')!.textContent).toBe('grinning face')
  })

  it('renders the data on the server', async () => {
    const html = await renderToString(createSSRApp({ render: () => picker({ data: emojiFixture }) }))
    expect(html).toContain('role="grid"')
  })
})
