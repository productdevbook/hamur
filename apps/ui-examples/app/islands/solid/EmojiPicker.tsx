import { createSignal, For } from 'solid-js'
import { addRecent } from '@hamur/ui-core'
import { EmojiPicker } from '@hamur/ui-solid/emoji-picker'
import { play } from './_play'

const labels: Record<string, string> = {
  'smileys-emotion': 'Smileys',
  'people-body': 'People',
  'animals-nature': 'Animals',
  'food-drink': 'Food',
  'travel-places': 'Travel',
  activities: 'Activities',
  objects: 'Objects',
  symbols: 'Symbols',
  flags: 'Flags',
  custom: 'Custom',
}

const partyParrot = {
  id: 'party-parrot',
  name: 'party parrot',
  tags: ['party', 'bird'],
  group: 'custom',
  version: 1,
  src: 'data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 22 22%22%3E%3Ccircle cx=%2211%22 cy=%2211%22 r=%2210%22 fill=%22%2322c55e%22/%3E%3C/svg%3E',
}

const loadEmoji = () =>
  import('@hamur/emoji-data/en').then(({ default: data }) => ({
    ...data,
    groups: [
      ...data.groups.map((group) => ({ ...group, label: labels[group.id] ?? group.label })),
      { id: 'custom', label: 'Custom' },
    ],
    emojis: [...data.emojis, partyParrot],
  }))

const categories = Object.entries(labels)

const tones = ['none', 'light', 'medium-light', 'medium', 'medium-dark', 'dark'] as const

export default function EmojiPickerExample() {
  const [recent, setRecent] = createSignal<string[]>([])
  const [last, setLast] = createSignal('none')
  return (
    <div class="stack">
      <EmojiPicker.Root
        class="emoji-picker"
        data={loadEmoji}
        recent={recent()}
        {...play('Root', {
          onEmojiSelect: (emoji: { name: string; value: string }) => {
            setLast(emoji.name)
            setRecent((list) => addRecent(list, emoji.value, 16))
          },
        })}
      >
        <div class="emoji-picker-bar">
          <EmojiPicker.Search class="emoji-picker-search" {...play('Search')} />
          <EmojiPicker.SearchClear class="emoji-picker-clear" {...play('SearchClear')}>
            Clear
          </EmojiPicker.SearchClear>
        </div>
        <EmojiPicker.Categories class="emoji-picker-categories" {...play('Categories')}>
          <For each={categories}>
            {(category) => (
              <EmojiPicker.Category
                value={category[0]}
                class="emoji-picker-category"
                {...play('Category')}
              >
                {category[1]}
              </EmojiPicker.Category>
            )}
          </For>
        </EmojiPicker.Categories>
        <EmojiPicker.Viewport class="emoji-picker-viewport" {...play('Viewport')}>
          <EmojiPicker.Loading class="emoji-picker-note" {...play('Loading')}>
            Loading emoji
          </EmojiPicker.Loading>
          <EmojiPicker.Error class="emoji-picker-note" {...play('Error')}>
            Emoji could not be loaded
          </EmojiPicker.Error>
          <EmojiPicker.Empty class="emoji-picker-note" {...play('Empty')}>
            No emoji found
          </EmojiPicker.Empty>
          <EmojiPicker.List class="emoji-picker-list" {...play('List')}>
            {(list) => (
              <For each={list.groups} keyed={(group) => group.id}>
                {(group) => (
                  <EmojiPicker.Group
                    group={group()}
                    class="emoji-picker-group"
                    {...play('Group')}
                  >
                    <EmojiPicker.GroupLabel
                      group={group()}
                      class="emoji-picker-group-label"
                      {...play('GroupLabel')}
                    />
                    <For each={group().rows} keyed={(row) => row.index}>
                      {(row) => (
                        <EmojiPicker.Row row={row()} class="emoji-picker-row" {...play('Row')}>
                          <For each={row().cells} keyed={(cell) => cell.key}>
                            {(cell) => (
                              <EmojiPicker.Item
                                cell={cell()}
                                class="emoji-picker-item"
                                {...play('Item')}
                              />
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
        </EmojiPicker.Viewport>
        <div class="emoji-picker-footer">
          <EmojiPicker.ActiveEmoji class="emoji-picker-active" {...play('ActiveEmoji')} />
          <EmojiPicker.SkinTone class="emoji-picker-tones" {...play('SkinTone')}>
            <For each={tones}>
              {(value) => (
                <EmojiPicker.SkinToneItem
                  value={value}
                  class="emoji-picker-tone"
                  {...play('SkinToneItem')}
                />
              )}
            </For>
          </EmojiPicker.SkinTone>
        </div>
      </EmojiPicker.Root>
      <p class="muted">
        Last emoji: <span id="emoji-picker-last">{last()}</span>
      </p>
    </div>
  )
}
