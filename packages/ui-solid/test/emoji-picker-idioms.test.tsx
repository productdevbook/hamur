import { For, flush } from 'solid-js'
import { render } from '@solidjs/testing-library'
import { reset } from '@hamur/ui-utils/warn'
import { vi } from 'vitest'
import { emojiFixture } from '../../ui-core/test/emoji-picker-fixture'
import { EmojiPicker } from '../src/emoji-picker'

const settle = async () => {
  flush()
  await Promise.resolve()
  await Promise.resolve()
  flush()
  await new Promise((resolve) => setTimeout(resolve, 10))
  flush()
}
const q = (container: Element, id: string) =>
  container.querySelector<HTMLElement>(`[data-testid="${id}"]`)!
const cells = (container: Element) => [
  ...container.querySelectorAll<HTMLElement>('[role="gridcell"]'),
]

const picker = (props: Record<string, unknown> = {}) => (
  <EmojiPicker.Root data={emojiFixture} emojiVersion={15} columns={5} virtualized={false} {...props}>
    <EmojiPicker.Search data-testid="search" />
    <EmojiPicker.Viewport>
      <EmojiPicker.Empty>No results</EmojiPicker.Empty>
      <EmojiPicker.List data-testid="list" />
    </EmojiPicker.Viewport>
    <EmojiPicker.SkinTone data-testid="tones">
      <For each={['none', 'light', 'dark'] as const}>
        {(value) => <EmojiPicker.SkinToneItem value={value} data-testid={`tone-${value}`} />}
      </For>
    </EmojiPicker.SkinTone>
  </EmojiPicker.Root>
)

describe('EmojiPicker idioms', () => {
  beforeEach(() => {
    reset()
  })

  it('renders the grid from the data with one-based indices and a status region', async () => {
    const { container } = render(() => picker())
    await settle()
    const list = q(container, 'list')
    expect(list.getAttribute('role')).toBe('grid')
    expect(list.getAttribute('aria-colcount')).toBe('5')
    expect(list.querySelectorAll('[role="rowgroup"]')).toHaveLength(5)
    expect(cells(list)[0]!.getAttribute('aria-label')).toBe('grinning face')
    expect(cells(list)[0]!.getAttribute('aria-colindex')).toBe('1')
    expect(container.querySelector('[role="status"]')).not.toBeNull()
    expect(container.querySelectorAll('[role="gridcell"][tabindex="0"]')).toHaveLength(1)
  })

  it('calls onEmojiSelect and onValueChange and marks the selected emoji', async () => {
    const onEmojiSelect = vi.fn()
    const onValueChange = vi.fn()
    const { container } = render(() => picker({ selectable: true, onEmojiSelect, onValueChange }))
    await settle()
    const pizza = cells(container).find((cell) => cell.getAttribute('aria-label') === 'pizza')!
    pizza.click()
    await settle()
    expect(onEmojiSelect.mock.calls[0]![0]).toMatchObject({ emoji: '🍕', name: 'pizza' })
    expect(onValueChange.mock.calls[0]![0]).toBe('🍕')
    expect(pizza.getAttribute('aria-selected')).toBe('true')
  })

  it('filters by the search and announces the count', async () => {
    const { container } = render(() => picker())
    await settle()
    const input = q(container, 'search') as HTMLInputElement
    input.value = 'pizza'
    input.dispatchEvent(new InputEvent('input', { bubbles: true }))
    await settle()
    expect(cells(container)).toHaveLength(1)
    expect(container.querySelector('[role="status"]')!.textContent).toBe('1 emoji found')
  })

  it('renders its own groups, rows and items from the List children function', async () => {
    const { container } = render(() => (
      <EmojiPicker.Root data={emojiFixture} emojiVersion={15} columns={5} virtualized={false}>
        <EmojiPicker.List>
          {({ groups }) => (
            <For each={groups} keyed={(group) => group.id}>
              {(group) => (
                <EmojiPicker.Group group={group()}>
                  <EmojiPicker.GroupLabel group={group()}>{`# ${group().label}`}</EmojiPicker.GroupLabel>
                  <For each={group().rows} keyed={(row) => row.index}>
                    {(row) => (
                      <EmojiPicker.Row row={row()}>
                        <For each={row().cells} keyed={(cell) => cell.key}>
                          {(cell) => (
                            <EmojiPicker.Item cell={cell()}>{cell().name}</EmojiPicker.Item>
                          )}
                        </For>
                      </EmojiPicker.Row>
                    )}
                  </For>
                </EmojiPicker.Group>
              )}
            </For>
          )}
        </EmojiPicker.List>
      </EmojiPicker.Root>
    ))
    await settle()
    expect(container.querySelector('[data-group="smileys"][aria-hidden="true"]')!.textContent).toBe(
      '# Smileys',
    )
    expect(cells(container)[0]!.textContent).toBe('grinning face')
  })
})
