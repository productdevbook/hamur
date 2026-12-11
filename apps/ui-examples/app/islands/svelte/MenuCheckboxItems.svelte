<script lang="ts">
  import { Menu } from '@hamur/ui-svelte/menu'

  let shown = $state<Record<string, boolean>>({ Minimap: true, Search: true, Sidebar: false })
</script>

<Menu.Root>
  <Menu.Trigger class="button">
    Workspace
    <svg class="caret" width="16" height="16" viewBox="0 0 16 16" fill="currentColor">
      <path d="M12 6H4l4 4.5z" />
    </svg>
  </Menu.Trigger>
  <Menu.Portal>
    <Menu.Positioner sideOffset={8} align="start">
      <Menu.Popup class="menu">
        {#each Object.keys(shown) as label (label)}
          <Menu.CheckboxItem
            class="menu-choice"
            checked={shown[label]}
            onCheckedChange={(checked: boolean) => (shown[label] = checked)}
          >
            <Menu.CheckboxItemIndicator class="menu-choice-indicator">
              <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor">
                <path d="m2.5 8.5 4 4 7-9" />
              </svg>
            </Menu.CheckboxItemIndicator>
            <span class="menu-choice-text">{label}</span>
          </Menu.CheckboxItem>
        {/each}
      </Menu.Popup>
    </Menu.Positioner>
  </Menu.Portal>
</Menu.Root>
