<script lang="ts">
  import { Menu } from '@hamur/ui-svelte/menu'

  const menus = {
    library: {
      heading: 'Library',
      groups: [
        ['Add to library', 'Add to favorites'],
        ['Create playlist', 'Create station'],
      ],
    },
    playback: {
      heading: 'Playback',
      groups: [
        ['Play now', 'Add to queue'],
        ['Play next', 'Play last', 'Sleep timer'],
      ],
    },
    share: {
      heading: 'Share',
      groups: [
        ['Copy link', 'Copy embed code'],
        ['Share to contacts', 'Share to social'],
      ],
    },
  }
  type MenuKey = keyof typeof menus

  const mediaMenu = Menu.createHandle<MenuKey>()
</script>

<div class="menu-row">
  <Menu.Trigger class="button" handle={mediaMenu} payload="library">Library</Menu.Trigger>
  <Menu.Trigger class="button" handle={mediaMenu} payload="playback">Playback</Menu.Trigger>
  <Menu.Trigger class="button" handle={mediaMenu} payload="share">Share</Menu.Trigger>
  <Menu.Root handle={mediaMenu} modal={false}>
    {#snippet children({ payload })}
      <Menu.Portal>
        <Menu.Positioner class="menu-morph-positioner" sideOffset={8} align="start">
          <Menu.Popup class="menu menu-morph">
            <Menu.Viewport class="menu-viewport">
              {#if payload}
                {@const menu = menus[payload as MenuKey]}
                {#each menu.groups as group, index (index)}
                  <Menu.Group>
                    {#if index === 0}
                      <Menu.GroupLabel class="menu-label">{menu.heading}</Menu.GroupLabel>
                    {/if}
                    {#each group as item (item)}
                      <Menu.Item class="menu-item">{item}</Menu.Item>
                    {/each}
                  </Menu.Group>
                  {#if index < menu.groups.length - 1}
                    <Menu.Separator class="menu-separator" />
                  {/if}
                {/each}
              {/if}
            </Menu.Viewport>
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    {/snippet}
  </Menu.Root>
</div>
