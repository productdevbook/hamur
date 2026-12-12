<script lang="ts">
  import { addRecent } from '@hamur/ui-core'
  import { EmojiPicker } from '@hamur/ui-svelte/emoji-picker'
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

  let recent = $state<string[]>([])
  let last = $state('none')

  function select(emoji: { name: string; value: string }) {
    last = emoji.name
    recent = addRecent(recent, emoji.value, 16)
  }
</script>

<div class="stack">
  <EmojiPicker.Root class="emoji-picker" data={loadEmoji} {recent} onEmojiSelect={select} {...play('Root')}>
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
