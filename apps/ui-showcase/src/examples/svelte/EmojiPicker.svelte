<script lang="ts">
  import { addRecent } from '@hamur/ui-core'
  import { EmojiPicker } from '@hamur/ui-svelte/emoji-picker'
  import { emojiData } from '../../assets/emoji-picker-data'
  import { play } from '../play'

  const categories = [
    ['smileys', 'Smileys'],
    ['people', 'People'],
    ['food', 'Food'],
    ['flags', 'Flags'],
    ['custom', 'Custom'],
  ]
  const tones = ['none', 'light', 'medium-light', 'medium', 'medium-dark', 'dark'] as const

  let recent = $state<string[]>([])
  let last = $state('none')

  function select(emoji: { name: string; value: string }) {
    last = emoji.name
    recent = addRecent(recent, emoji.value, 16)
  }
</script>

<div class="stack">
  <EmojiPicker.Root class="emoji-picker" data={emojiData} {recent} onEmojiSelect={select} {...play('Root')}>
    <div class="emoji-picker-bar">
      <EmojiPicker.Search class="emoji-picker-search" {...play('Search')} />
      <EmojiPicker.SearchClear class="emoji-picker-clear" {...play('SearchClear')}>Clear</EmojiPicker.SearchClear>
    </div>
    <EmojiPicker.Categories class="emoji-picker-categories" {...play('Categories')}>
      {#each categories as [value, label] (value)}
        <EmojiPicker.Category {value} class="emoji-picker-category" {...play('Category')}>{label}</EmojiPicker.Category>
      {/each}
    </EmojiPicker.Categories>
    <EmojiPicker.Viewport class="emoji-picker-viewport" {...play('Viewport')}>
      <EmojiPicker.Loading class="emoji-picker-note" {...play('Loading')}>Loading emoji</EmojiPicker.Loading>
      <EmojiPicker.Error class="emoji-picker-note" {...play('Error')}>Emoji could not be loaded</EmojiPicker.Error>
      <EmojiPicker.Empty class="emoji-picker-note" {...play('Empty')}>No emoji found</EmojiPicker.Empty>
      <EmojiPicker.List class="emoji-picker-list" {...play('List')}>
        {#snippet children({ groups })}
          {#each groups as group (group.id)}
            <EmojiPicker.Group {group} class="emoji-picker-group" {...play('Group')}>
              <EmojiPicker.GroupLabel {group} class="emoji-picker-group-label" {...play('GroupLabel')} />
              {#each group.rows as row (row.index)}
                <EmojiPicker.Row {row} class="emoji-picker-row" {...play('Row')}>
                  {#each row.cells as cell (cell.key)}
                    <EmojiPicker.Item {cell} class="emoji-picker-item" {...play('Item')} />
                  {/each}
                </EmojiPicker.Row>
              {/each}
            </EmojiPicker.Group>
          {/each}
        {/snippet}
      </EmojiPicker.List>
    </EmojiPicker.Viewport>
    <div class="emoji-picker-footer">
      <EmojiPicker.ActiveEmoji class="emoji-picker-active" {...play('ActiveEmoji')} />
      <EmojiPicker.SkinTone class="emoji-picker-tones" {...play('SkinTone')}>
        {#each tones as value (value)}
          <EmojiPicker.SkinToneItem {value} class="emoji-picker-tone" {...play('SkinToneItem')} />
        {/each}
      </EmojiPicker.SkinTone>
    </div>
  </EmojiPicker.Root>
  <p class="muted">Last emoji: <span id="emoji-picker-last">{last}</span></p>
</div>
