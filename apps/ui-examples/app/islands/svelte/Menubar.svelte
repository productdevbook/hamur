<script lang="ts">
  import { Menu } from '@hamur/ui-svelte/menu'
  import { Menubar } from '@hamur/ui-svelte/menubar'
  import { play } from './_play'

  const menus = [
    { label: 'File', items: ['New file', 'Open...', 'Save'] },
    { label: 'Edit', items: ['Undo', 'Redo', 'Cut', 'Copy', 'Paste'] },
    { label: 'View', items: ['Zoom in', 'Zoom out', 'Full screen'] },
  ]
</script>

<Menubar style="display: flex; gap: 4px" {...play('Menubar')}>
  {#each menus as menu (menu.label)}
    <Menu.Root>
      <Menu.Trigger class="button">{menu.label}</Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner sideOffset={6}>
          <Menu.Popup class="menu">
            {#each menu.items as item (item)}
              <Menu.Item class="menu-item">{item}</Menu.Item>
            {/each}
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  {/each}
</Menubar>
