<script lang="ts">
  import {
    EmojiPicker,
    EmojiPickerActiveEmoji,
    EmojiPickerCategories,
    EmojiPickerCategory,
    EmojiPickerEmpty,
    EmojiPickerGroup,
    EmojiPickerGroupLabel,
    EmojiPickerItem,
    EmojiPickerList,
    EmojiPickerRow,
    EmojiPickerSearch,
    EmojiPickerSearchClear,
    EmojiPickerSkinTone,
    EmojiPickerSkinToneItem,
    EmojiPickerViewport,
  } from '../../../svelte/emoji-picker'

  let {
    data,
    tones,
  }: {
    data: { locale: string; version: number; groups: { id: string; label: string }[]; emojis: any[] }
    tones: readonly ('none' | 'light' | 'medium-light' | 'medium' | 'medium-dark' | 'dark')[]
  } = $props()
</script>

<EmojiPicker {data} selectable emojiVersion={15} virtualized={false} class="mt-7">
  <EmojiPickerSearch />
  <EmojiPickerSearchClear />
  <EmojiPickerCategories>
    {#each data.groups as group (group.id)}
      <EmojiPickerCategory value={group.id}>{group.label.slice(0, 1)}</EmojiPickerCategory>
    {/each}
  </EmojiPickerCategories>
  <EmojiPickerViewport>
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
  <EmojiPickerActiveEmoji />
  <EmojiPickerSkinTone>
    {#each tones as tone (tone)}
      <EmojiPickerSkinToneItem value={tone} />
    {/each}
  </EmojiPickerSkinTone>
</EmojiPicker>
