<script lang="ts">
  import { ContextMenu } from '../../src/context-menu'
  import { Menu } from '../../src/menu'
  import { Menubar } from '../../src/menubar'

  // A menu whose submenu starts open, as a Menu, a ContextMenu or a menu of a Menubar.
  let { kind = 'menu' }: { kind?: 'menu' | 'context-menu' | 'menubar' } = $props()
</script>

{#snippet items()}
  <Menu.Item data-testid="Back">Back</Menu.Item>
  <Menu.Item data-testid="Forward">Forward</Menu.Item>
  <Menu.SubmenuRoot defaultOpen>
    <Menu.SubmenuTrigger data-testid="submenu-trigger">More</Menu.SubmenuTrigger>
    <Menu.Portal>
      <Menu.Positioner>
        <Menu.Popup data-testid="submenu-popup">
          <Menu.Item data-testid="Save">Save</Menu.Item>
        </Menu.Popup>
      </Menu.Positioner>
    </Menu.Portal>
  </Menu.SubmenuRoot>
{/snippet}

{#snippet popup()}
  <Menu.Portal>
    <Menu.Positioner>
      <Menu.Popup data-testid="popup">{@render items()}</Menu.Popup>
    </Menu.Positioner>
  </Menu.Portal>
{/snippet}

{#if kind === 'context-menu'}
  <ContextMenu.Root>
    <ContextMenu.Trigger data-testid="trigger">Right click here</ContextMenu.Trigger>
    {@render popup()}
  </ContextMenu.Root>
{:else if kind === 'menubar'}
  <Menubar>
    <Menu.Root>
      <Menu.Trigger data-testid="trigger">File</Menu.Trigger>
      {@render popup()}
    </Menu.Root>
  </Menubar>
{:else}
  <Menu.Root>
    <Menu.Trigger data-testid="trigger">Open</Menu.Trigger>
    {@render popup()}
  </Menu.Root>
{/if}
