<script lang="ts">
  import { EmojiPicker } from '@hamur/ui-svelte/emoji-picker'
  import { Popover } from '@hamur/ui-svelte/popover'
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

  let open = $state(false)
  let chosen = $state('')

  function select(emoji: { emoji: string }) {
    chosen = emoji.emoji
    open = false
  }
</script>

<Popover.Root {open} onOpenChange={(next) => (open = next)} {...play('Root')}>
  <Popover.Trigger class="button" {...play('Trigger')}>{chosen || 'Add a reaction'}</Popover.Trigger>
  <Popover.Portal>
    <Popover.Positioner sideOffset={8}>
      <Popover.Popup class="popover emoji-picker-popup" aria-label="Reaction">
        <EmojiPicker.Root class="emoji-picker" data={loadEmoji} columns={6} onEmojiSelect={select}>
          <EmojiPicker.Search class="emoji-picker-search" />
          <EmojiPicker.Viewport class="emoji-picker-viewport">
            <EmojiPicker.Empty class="emoji-picker-note">No emoji found</EmojiPicker.Empty>
            <EmojiPicker.List class="emoji-picker-list">
              {#snippet children({ groups })}
                {#each groups as group (group.id)}
                  <EmojiPicker.Group {group} class="emoji-picker-group">
                    <EmojiPicker.GroupLabel {group} class="emoji-picker-group-label" />
                    {#each group.rows as row (row.index)}
                      <EmojiPicker.Row {row} class="emoji-picker-row">
                        {#each row.cells as cell (cell.key)}
                          <EmojiPicker.Item {cell} class="emoji-picker-item" />
                        {/each}
                      </EmojiPicker.Row>
                    {/each}
                  </EmojiPicker.Group>
                {/each}
              {/snippet}
            </EmojiPicker.List>
          </EmojiPicker.Viewport>
        </EmojiPicker.Root>
      </Popover.Popup>
    </Popover.Positioner>
  </Popover.Portal>
</Popover.Root>
