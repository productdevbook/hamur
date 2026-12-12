<script lang="ts">
  import { EmojiPicker } from '@hamur/ui-svelte/emoji-picker'
  import { Popover } from '@hamur/ui-svelte/popover'
  import { loadEmojiData } from '../../assets/emoji-data'
  import { play } from './_play'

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
        <EmojiPicker.Root class="emoji-picker" data={loadEmojiData} columns={6} onEmojiSelect={select}>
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
