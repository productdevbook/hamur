<script lang="ts">
  import { EmojiPicker } from '../../src/emoji-picker'
  import { emojiFixture } from '../../../ui-core/test/emoji-picker-fixture'

  let { custom = false, ...root }: Record<string, any> = $props()
</script>

<EmojiPicker.Root data={emojiFixture} emojiVersion={15} columns={5} virtualized={false} {...root}>
  <EmojiPicker.Search data-testid="search" />
  <EmojiPicker.Viewport>
    <EmojiPicker.Empty>No results</EmojiPicker.Empty>
    {#if custom}
      <EmojiPicker.List data-testid="list">
        {#snippet children({ groups })}
          {#each groups as group (group.id)}
            <EmojiPicker.Group {group}>
              {#snippet children()}
                <EmojiPicker.GroupLabel {group}>
                  {#snippet children()}# {group.label}{/snippet}
                </EmojiPicker.GroupLabel>
                {#each group.rows as row (row.index)}
                  <EmojiPicker.Row {row}>
                    {#snippet children()}
                      {#each row.cells as cell (cell.key)}
                        <EmojiPicker.Item {cell}>
                          {#snippet children()}{cell.name}{/snippet}
                        </EmojiPicker.Item>
                      {/each}
                    {/snippet}
                  </EmojiPicker.Row>
                {/each}
              {/snippet}
            </EmojiPicker.Group>
          {/each}
        {/snippet}
      </EmojiPicker.List>
    {:else}
      <EmojiPicker.List data-testid="list" />
    {/if}
  </EmojiPicker.Viewport>
  {#each ['none', 'light', 'dark'] as const as value (value)}
    <EmojiPicker.SkinToneItem {value} data-testid={`tone-${value}`} />
  {/each}
</EmojiPicker.Root>
