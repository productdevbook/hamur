<script lang="ts">
  import { Breadcrumb } from '@hamur/ui-svelte/breadcrumb'
  import { Menu } from '@hamur/ui-svelte/menu'
  import { play } from '../play'

  interface Level {
    label: string
    href: string
  }

  const levels: Level[] = [
    { label: 'Home', href: '#home' },
    { label: 'Docs', href: '#docs' },
    { label: 'Components', href: '#components' },
    { label: 'Navigation', href: '#navigation' },
    { label: 'Breadcrumb', href: '#breadcrumb' },
    { label: 'API', href: '#api' },
  ]
</script>

<Breadcrumb.Root {...play('Root')}>
  <Breadcrumb.List class="breadcrumb-list" {...play('List')}>
    <Breadcrumb.Collection
      items={levels}
      maxItems={4}
      itemsAfterCollapse={2}
      {...play('Collection')}
    >
      {#snippet children(entry)}
        {#if !(entry.type === 'ellipsis' ? entry.start === 0 : entry.first)}
          <Breadcrumb.Separator class="breadcrumb-separator" {...play('Separator')} />
        {/if}
        <Breadcrumb.Item class="breadcrumb-item" {...play('Item')}>
          {#if entry.type === 'ellipsis'}
            <Menu.Root>
              <Menu.Trigger class="breadcrumb-ellipsis-trigger" aria-label={entry.label}>
                <Breadcrumb.Ellipsis {...play('Ellipsis')} />
              </Menu.Trigger>
              <Menu.Portal>
                <Menu.Positioner sideOffset={6} align="start">
                  <Menu.Popup class="menu">
                    {#each entry.items as level (level.href)}
                      <Menu.LinkItem class="menu-item breadcrumb-menu-link" href={level.href}>
                        {level.label}
                      </Menu.LinkItem>
                    {/each}
                  </Menu.Popup>
                </Menu.Positioner>
              </Menu.Portal>
            </Menu.Root>
          {:else if entry.last}
            <Breadcrumb.Page class="breadcrumb-page" {...play('Page')}>
              {entry.item.label}
            </Breadcrumb.Page>
          {:else}
            <Breadcrumb.Link class="breadcrumb-link" href={entry.item.href} {...play('Link')}>
              {entry.item.label}
            </Breadcrumb.Link>
          {/if}
        </Breadcrumb.Item>
      {/snippet}
    </Breadcrumb.Collection>
  </Breadcrumb.List>
</Breadcrumb.Root>
