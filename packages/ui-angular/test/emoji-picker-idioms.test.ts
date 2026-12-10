import { Component, signal } from '@angular/core'
import { describe, expect, it, vi } from 'vitest'
import { emojiFixture } from '../../ui-core/test/emoji-picker-fixture'
import { EmojiPicker, EmojiPickerListContent } from '../src/emoji-picker'
import { flush, render, screen } from './helpers'

const template = `<div
    hamurEmojiPickerRoot
    #r="hamurEmojiPickerRoot"
    [data]="data"
    [emojiVersion]="15"
    [columns]="5"
    [virtualized]="false"
    [selectable]="true"
    (emojiSelect)="selected($event.emoji.name)"
    (valueChange)="value.set($event.value)"
  >
    <input hamurEmojiPickerSearch data-testid="search" />
    <div hamurEmojiPickerViewport>
      <div hamurEmojiPickerList data-testid="list">
        <ng-template hamurEmojiPickerListContent let-list>
          @for (group of list.groups; track group.id) {
            <div hamurEmojiPickerGroup [group]="group">
              <div hamurEmojiPickerGroupLabel [group]="group">{{ group.label }}</div>
              @for (row of group.rows; track row.index) {
                <div hamurEmojiPickerRow [row]="row">
                  @for (cell of row.cells; track cell.key) {
                    <div hamurEmojiPickerItem [cell]="cell">{{ cell.emoji }}</div>
                  }
                </div>
              }
            </div>
          }
        </ng-template>
      </div>
    </div>
    <button hamurEmojiPickerSkinToneItem value="dark" data-testid="dark"></button>
    <output data-testid="out">{{ r.state().count }}</output>
  </div>`

const selected = vi.fn()
const value = signal<string | null>(null)

@Component({ selector: 'emoji-picker-host', imports: [EmojiPicker, EmojiPickerListContent], template })
class Host {
  data = emojiFixture
  selected = selected
  value = value
}

function setup() {
  value.set(null)
  return { Host, selected, value }
}

describe('EmojiPicker idioms', () => {
  it('renders the grid from the content template with one-based indices and a status region', async () => {
    const { Host } = setup()
    await render(Host)
    const list = screen.getByTestId('list')
    expect(list.getAttribute('role')).toBe('grid')
    expect(list.getAttribute('aria-colcount')).toBe('5')
    expect(list.querySelectorAll('[role="rowgroup"]')).toHaveLength(5)
    const cells = list.querySelectorAll('[role="gridcell"]')
    expect(cells[0]!.getAttribute('aria-label')).toBe('grinning face')
    expect(cells[0]!.getAttribute('aria-colindex')).toBe('1')
    expect(document.querySelector('[role="status"]')).not.toBeNull()
    expect(screen.getByTestId('out').textContent).toBe(String(emojiFixture.emojis.length))
  })

  it('emits emojiSelect and valueChange when an emoji is chosen', async () => {
    const { Host, selected, value } = setup()
    const { user } = await render(Host)
    const pizza = [...document.querySelectorAll('[role="gridcell"]')].find(
      (cell) => cell.getAttribute('aria-label') === 'pizza',
    ) as HTMLElement
    await user.click(pizza)
    await flush()
    expect(selected).toHaveBeenCalledWith('pizza')
    expect(value()).toBe('🍕')
    expect(pizza.getAttribute('aria-selected')).toBe('true')
  })

  it('filters by the search and moves into the grid with Down', async () => {
    const { Host } = setup()
    const { user } = await render(Host)
    const search = screen.getByTestId('search') as HTMLInputElement
    await user.click(search)
    await user.keyboard('pizza')
    await flush()
    expect(document.querySelectorAll('[role="gridcell"]')).toHaveLength(1)
    expect(document.querySelector('[role="status"]')!.textContent).toBe('1 emoji found')
    await user.keyboard('{ArrowDown}')
    await flush()
    expect(document.activeElement).toBe(document.querySelector('[role="gridcell"]'))
  })

  it('applies the skin tone from a skin tone item', async () => {
    const { Host } = setup()
    const { user } = await render(Host)
    await user.click(screen.getByTestId('dark'))
    await flush()
    expect(screen.getByTestId('dark').getAttribute('aria-checked')).toBe('true')
    const wave = [...document.querySelectorAll('[role="gridcell"]')].find(
      (cell) => cell.getAttribute('aria-label') === 'waving hand',
    )!
    expect(wave.textContent).toBe('👋🏿')
  })
})
