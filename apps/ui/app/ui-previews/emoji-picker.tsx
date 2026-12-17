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
} from '@hamur/ui/react/emoji-picker'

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
      <div className="flex items-center gap-1">
        <EmojiPickerSearch placeholder="Search emoji" />
        <EmojiPickerSearchClear />
      </div>
      <EmojiPickerCategories>
        {categories.map(([value, glyph]) => (
          <EmojiPickerCategory key={value} value={value}>
            {glyph}
          </EmojiPickerCategory>
        ))}
      </EmojiPickerCategories>
      <EmojiPickerViewport>
        <EmojiPickerLoading>Loading emoji</EmojiPickerLoading>
        <EmojiPickerError>Emoji could not be loaded</EmojiPickerError>
        <EmojiPickerEmpty>No emoji found</EmojiPickerEmpty>
        <EmojiPickerList>
          {({ groups }) =>
            groups.map((group) => (
              <EmojiPickerGroup key={group.id} group={group}>
                <EmojiPickerGroupLabel group={group} />
                {group.rows.map((row) => (
                  <EmojiPickerRow key={row.index} row={row}>
                    {row.cells.map((cell) => (
                      <EmojiPickerItem key={cell.key} cell={cell} />
                    ))}
                  </EmojiPickerRow>
                ))}
              </EmojiPickerGroup>
            ))
          }
        </EmojiPickerList>
      </EmojiPickerViewport>
      <div className="flex items-center justify-between border-t pt-2">
        <EmojiPickerActiveEmoji />
        <EmojiPickerSkinTone>
          {tones.map((tone) => (
            <EmojiPickerSkinToneItem key={tone} value={tone} />
          ))}
        </EmojiPickerSkinTone>
      </div>
    </EmojiPicker>
  )
}
