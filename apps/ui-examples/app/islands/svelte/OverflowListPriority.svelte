<script lang="ts">
  import { Menu } from '@hamur/ui-svelte/menu'
  import { OverflowList } from '@hamur/ui-svelte/overflow-list'
  import { play } from './_play'

  const folders = [
    { name: 'Inbox', priority: 3 },
    { name: 'Starred', priority: 2 },
    { name: 'Sent', priority: 1 },
    { name: 'Drafts', priority: 1 },
    { name: 'Archive', priority: 0 },
    { name: 'Spam', priority: 0 },
    { name: 'Trash', priority: 0 },
  ]
  let hidden = $state<string[]>([])

  function changed(items: { value: string | undefined }[]) {
    hidden = items.map((item) => item.value ?? '')
  }
</script>

<div class="stack">
  <div class="overflow-list-frame">
    <OverflowList.Root class="overflow-list" labels={{ indicator: '{count} more items' }} {...play('Root', { onHiddenItemsChange: changed })}>
      {#each folders as folder (folder.name)}
        <OverflowList.Item
          value={folder.name}
          priority={folder.priority}
          class="overflow-list-chip"
          {...play('Item')}
        >
          {folder.name}
        </OverflowList.Item>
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
  <p class="muted">
    {hidden.length ? `Hidden: ${hidden.join(', ')}` : 'Nothing hidden'}. Lower priorities hide first.
  </p>
</div>
