<script lang="ts">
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
  } from '@hamur/ui/svelte/emoji-picker/index.js'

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
</script>

<EmojiPicker data={loadEmoji}>
  <div class="flex items-center gap-1">
    <EmojiPickerSearch placeholder="Search emoji" />
    <EmojiPickerSearchClear />
  </div>
  <EmojiPickerCategories>
    {#each categories as [value, glyph] (value)}
      <EmojiPickerCategory {value}>{glyph}</EmojiPickerCategory>
    {/each}
  </EmojiPickerCategories>
  <EmojiPickerViewport>
    <EmojiPickerLoading>Loading emoji</EmojiPickerLoading>
    <EmojiPickerError>Emoji could not be loaded</EmojiPickerError>
    <EmojiPickerEmpty>No emoji found</EmojiPickerEmpty>
    <EmojiPickerList>
      {#snippet children({ groups })}
        {#each groups as group (group.id)}
          <EmojiPickerGroup {group}>
            <EmojiPickerGroupLabel {group} />
            {#each group.rows as row (row.index)}
              <EmojiPickerRow {row}>
                {#each row.cells as cell (cell.key)}
                  <EmojiPickerItem {cell} />
                {/each}
              </EmojiPickerRow>
            {/each}
          </EmojiPickerGroup>
        {/each}
      {/snippet}
    </EmojiPickerList>
  </EmojiPickerViewport>
  <div class="flex items-center justify-between border-t pt-2">
    <EmojiPickerActiveEmoji />
    <EmojiPickerSkinTone>
      {#each tones as tone (tone)}
        <EmojiPickerSkinToneItem value={tone} />
      {/each}
    </EmojiPickerSkinTone>
  </div>
</EmojiPicker>
