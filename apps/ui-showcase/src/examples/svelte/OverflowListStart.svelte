<script lang="ts">
  import { Menu } from '@hamur/ui-svelte/menu'
  import { OverflowList } from '@hamur/ui-svelte/overflow-list'
  import { play } from '../play'

  const trail = ['Home', 'Docs', 'Components', 'Navigation', 'Overflow List', 'Examples']
</script>

<div class="stack">
  <div class="overflow-list-frame">
    <nav aria-label="Breadcrumb">
      <OverflowList.Root class="overflow-list" collapseFrom="start" {...play('Root')}>
        {#each trail as name, index (name)}
          <OverflowList.Item
            value={name}
            pinned={index === 0 || index === trail.length - 1}
            class="overflow-list-crumb"
            {...play('Item')}
          >
            <a class="breadcrumb-link" href={`#${name}`}>{name}</a>
          </OverflowList.Item>
          {#if index === 0}
            <OverflowList.Indicator class="overflow-list-crumb" {...play('Indicator')}>
              {#snippet children(state)}
                <Menu.Root>
                  <Menu.Trigger class="breadcrumb-ellipsis-trigger" aria-label={state.label}>…</Menu.Trigger>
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
          {/if}
        {/each}
      </OverflowList.Root>
    </nav>
  </div>
  <p class="muted">The first and last crumbs stay; the rest hide from the start.</p>
</div>
