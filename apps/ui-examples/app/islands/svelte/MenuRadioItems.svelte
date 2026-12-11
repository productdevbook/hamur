<script lang="ts">
  import { Menu } from '@hamur/ui-svelte/menu'

  let value = $state('date')
  const options = [
    { value: 'date', label: 'Date' },
    { value: 'name', label: 'Name' },
    { value: 'type', label: 'Type' },
  ]
</script>

<Menu.Root>
  <Menu.Trigger class="button">
    Sort
    <svg class="caret" width="16" height="16" viewBox="0 0 16 16" fill="currentColor">
      <path d="M12 6H4l4 4.5z" />
    </svg>
  </Menu.Trigger>
  <Menu.Portal>
    <Menu.Positioner sideOffset={8} align="start">
      <Menu.Popup class="menu">
        <Menu.RadioGroup {value} onValueChange={(next: string) => (value = next)}>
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
      </Menu.Popup>
    </Menu.Positioner>
  </Menu.Portal>
</Menu.Root>
