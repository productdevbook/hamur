<script lang="ts">
  import { Menu } from '@hamur/ui-svelte/menu'

  let value = $state('date')
  const options = [
    { value: 'date', label: 'Date' },
    { value: 'name', label: 'Name' },
    { value: 'type', label: 'Type' },
  ]
  let shown = $state<Record<string, boolean>>({ Minimap: true, Search: true, Sidebar: false })
</script>

<Menu.Root>
  <Menu.Trigger class="button">
    View
    <svg class="caret" width="16" height="16" viewBox="0 0 16 16" fill="currentColor">
      <path d="M12 6H4l4 4.5z" />
    </svg>
  </Menu.Trigger>
  <Menu.Portal>
    <Menu.Positioner sideOffset={8} align="start">
      <Menu.Popup class="menu">
        <Menu.RadioGroup {value} onValueChange={(next: string) => (value = next)}>
          <Menu.GroupLabel class="menu-label">Sort</Menu.GroupLabel>
          {#each options as option (option.value)}
            <Menu.RadioItem class="menu-choice" value={option.value}>
              <Menu.RadioItemIndicator class="menu-choice-indicator">
                <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor">
                  <path d="m2.5 8.5 4 4 7-9" />
                </svg>
              </Menu.RadioItemIndicator>
              <span class="menu-choice-text">{option.label}</span>
            </Menu.RadioItem>
          {/each}
        </Menu.RadioGroup>

        <Menu.Separator class="menu-separator" />

        <Menu.Group>
          <Menu.GroupLabel class="menu-label">Workspace</Menu.GroupLabel>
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
        </Menu.Group>
      </Menu.Popup>
    </Menu.Positioner>
  </Menu.Portal>
</Menu.Root>
