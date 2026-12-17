import { For } from 'solid-js'
import {
  EmojiPicker,
  EmojiPickerActiveEmoji,
  EmojiPickerCategories,
  EmojiPickerCategory,
  EmojiPickerEmpty,
  EmojiPickerError,
  EmojiPickerGroup,
  EmojiPickerGroupLabel,
  EmojiPickerItem,
  EmojiPickerList,
  EmojiPickerLoading,
  EmojiPickerRow,
  EmojiPickerSearch,
  EmojiPickerSearchClear,
  EmojiPickerSkinTone,
  EmojiPickerSkinToneItem,
  EmojiPickerViewport,
} from '@hamur/ui/solid/emoji-picker'

const categories = [
  ['smileys-emotion', '😀'],
  ['people-body', '👋'],
  ['animals-nature', '🐻'],
  ['food-drink', '🍔'],
  ['travel-places', '✈️'],
  ['activities', '⚽'],
  ['objects', '💡'],
  ['symbols', '🔣'],
  ['flags', '🏁'],
] as const

const tones = ['none', 'light', 'medium-light', 'medium', 'medium-dark', 'dark'] as const

const loadEmoji = () => import('@hamur/emoji-data/en').then((module) => module.default)

export default function EmojiPickerDemo() {
  return (
    <EmojiPicker data={loadEmoji}>
      <div class="flex items-center gap-1">
        <EmojiPickerSearch placeholder="Search emoji" />
        <EmojiPickerSearchClear />
      </div>
      <EmojiPickerCategories>
        <For each={categories}>
          {(category) => (
            <EmojiPickerCategory value={category[0]}>{category[1]}</EmojiPickerCategory>
          )}
        </For>
      </EmojiPickerCategories>
      <EmojiPickerViewport>
        <EmojiPickerLoading>Loading emoji</EmojiPickerLoading>
        <EmojiPickerError>Emoji could not be loaded</EmojiPickerError>
        <EmojiPickerEmpty>No emoji found</EmojiPickerEmpty>
        <EmojiPickerList>
          {(list) => (
            <For each={list.groups} keyed={(group) => group.id}>
              {(group) => (
                <EmojiPickerGroup group={group()}>
                  <EmojiPickerGroupLabel group={group()} />
                  <For each={group().rows} keyed={(row) => row.index}>
                    {(row) => (
                      <EmojiPickerRow row={row()}>
                        <For each={row().cells} keyed={(cell) => cell.key}>
                          {(cell) => <EmojiPickerItem cell={cell()} />}
                        </For>
                      </EmojiPickerRow>
                    )}
                  </For>
                </EmojiPickerGroup>
              )}
            </For>
          )}
        </EmojiPickerList>
      </EmojiPickerViewport>
      <div class="flex items-center justify-between border-t pt-2">
        <EmojiPickerActiveEmoji />
        <EmojiPickerSkinTone>
          <For each={tones}>{(tone) => <EmojiPickerSkinToneItem value={tone} />}</For>
        </EmojiPickerSkinTone>
      </div>
    </EmojiPicker>
  )
}
