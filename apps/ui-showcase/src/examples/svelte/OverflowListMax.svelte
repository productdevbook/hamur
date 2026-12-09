<script lang="ts">
  import { Menu } from '@hamur/ui-svelte/menu'
  import { OverflowList } from '@hamur/ui-svelte/overflow-list'
  import { play } from '../play'

  const photos = ['Beach', 'Forest', 'Harbor', 'Market', 'Station', 'Summit', 'Bridge']
  let max = $state(3)
</script>

<div class="stack">
  <div class="overflow-list-frame overflow-list-wide">
    <OverflowList.Root class="overflow-list" labels={{ indicator: '{count} more items' }} maxVisibleItems={max} {...play('Root')}>
      {#each photos as photo (photo)}
        <OverflowList.Item value={photo} class="overflow-list-chip" {...play('Item')}>{photo}</OverflowList.Item>
      {/each}
      <OverflowList.Indicator class="overflow-list-indicator" {...play('Indicator')}>
        {#snippet children(state)}
        <Menu.Root>
          <Menu.Trigger class="button" aria-label={state.label}>{state.hiddenCount} more</Menu.Trigger>
          <Menu.Portal>
            <Menu.Positioner sideOffset={6}>
              <Menu.Popup class="menu">
                <OverflowList.HiddenItems>
                  {#snippet children(entry)}
                    <Menu.Item class="menu-item">{entry.value}</Menu.Item>
                  {/snippet}
                </OverflowList.HiddenItems>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
        {/snippet}
      </OverflowList.Indicator>
    </OverflowList.Root>
  </div>
  <div class="overflow-list-controls">
    <button type="button" class="button" disabled={max <= 1} onclick={() => (max -= 1)}>Show fewer</button>
    <button type="button" class="button" disabled={max >= photos.length} onclick={() => (max += 1)}>
      Show more
    </button>
  </div>
  <p class="muted">Showing at most {max} of 7 photos.</p>
</div>
