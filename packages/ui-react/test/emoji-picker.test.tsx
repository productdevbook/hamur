import * as React from 'react'
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { renderToString } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { emojiFixture } from '../../ui-core/test/emoji-picker-fixture'
import { EmojiPicker } from '../src/emoji-picker'

;(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true

const roots: { unmount(): void; container: HTMLElement }[] = []
afterEach(() => {
  for (const entry of roots.splice(0)) {
    act(() => entry.unmount())
    entry.container.remove()
  }
})

const settle = () => act(async () => void (await new Promise((resolve) => setTimeout(resolve, 0))))

async function mount(ui: React.ReactElement) {
  const container = document.createElement('div')
  document.body.append(container)
  const root = createRoot(container)
  roots.push({ unmount: () => root.unmount(), container })
  await act(async () => root.render(ui))
  await settle()
  return container
}

const picker = (props: Record<string, unknown> = {}) => (
  <EmojiPicker.Root data={emojiFixture} emojiVersion={15} columns={5} virtualized={false} {...props}>
    <EmojiPicker.Search data-testid="search" />
    <EmojiPicker.Viewport>
      <EmojiPicker.Empty>No results</EmojiPicker.Empty>
      <EmojiPicker.List data-testid="list" />
    </EmojiPicker.Viewport>
    {(['none', 'light', 'dark'] as const).map((value) => (
      <EmojiPicker.SkinToneItem key={value} value={value} />
    ))}
  </EmojiPicker.Root>
)

describe('EmojiPicker in React', () => {
  it('renders the grid from the data with one-based indices and a status region', async () => {
    const container = await mount(picker())
    const list = container.querySelector('[data-testid="list"]')!
    expect(list.getAttribute('role')).toBe('grid')
    expect(list.getAttribute('aria-colcount')).toBe('5')
    expect(list.querySelectorAll('[role="rowgroup"]')).toHaveLength(5)
    const cells = list.querySelectorAll('[role="gridcell"]')
    expect(cells[0]!.getAttribute('aria-label')).toBe('grinning face')
    expect(cells[0]!.getAttribute('aria-colindex')).toBe('1')
    expect(container.querySelector('[role="status"]')).not.toBeNull()
  })

  it('calls onEmojiSelect and onValueChange when a selectable emoji is chosen', async () => {
    const onEmojiSelect = vi.fn()
    const onValueChange = vi.fn()
    const container = await mount(picker({ selectable: true, onEmojiSelect, onValueChange }))
    const pizza = [...container.querySelectorAll('[role="gridcell"]')].find(
      (cell) => cell.getAttribute('aria-label') === 'pizza',
    ) as HTMLElement
    await act(async () => pizza.click())
    expect(onEmojiSelect.mock.calls[0]![0]).toMatchObject({ emoji: '🍕', name: 'pizza' })
    expect(onValueChange.mock.calls[0]![0]).toBe('🍕')
    expect(pizza.getAttribute('aria-selected')).toBe('true')
  })

  it('renders its own groups, rows and items from the List children function', async () => {
    const container = await mount(
      <EmojiPicker.Root data={emojiFixture} emojiVersion={15} columns={5} virtualized={false}>
        <EmojiPicker.List>
          {({ groups }) =>
            groups.map((group) => (
              <EmojiPicker.Group key={group.id} group={group}>
                <EmojiPicker.GroupLabel group={group}>{`# ${group.label}`}</EmojiPicker.GroupLabel>
                {group.rows.map((row) => (
                  <EmojiPicker.Row key={row.index} row={row}>
                    {row.cells.map((cell) => (
                      <EmojiPicker.Item key={cell.key} cell={cell}>
                        {cell.name}
                      </EmojiPicker.Item>
                    ))}
                  </EmojiPicker.Row>
                ))}
              </EmojiPicker.Group>
            ))
          }
        </EmojiPicker.List>
      </EmojiPicker.Root>,
    )
    expect(container.querySelector('[data-group="smileys"][aria-hidden="true"]')!.textContent).toBe(
      '# Smileys',
    )
    expect(container.querySelector('[role="gridcell"]')!.textContent).toBe('grinning face')
  })

  it('renders the data on the server', () => {
    expect(renderToString(picker())).toContain('role="grid"')
  })
})
