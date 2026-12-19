<script lang="ts">
  import { Menu } from '@hamur/ui-svelte/menu'
  import { Menubar } from '@hamur/ui-svelte/menubar'
  import { play } from './_play'

  let shown = $state<Record<string, boolean>>({
    'Status bar': true,
    'Line numbers': true,
    'Word wrap': false,
  })
  const names = $derived(Object.keys(shown).filter((name) => shown[name]))
</script>

<div class="stack">
  <Menubar style="display: flex; gap: 4px" {...play('Menubar')}>
    <Menu.Root>
      <Menu.Trigger class="button">File</Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner sideOffset={6}>
          <Menu.Popup class="menu">
            <Menu.Item class="menu-item">New file</Menu.Item>
            <Menu.Item class="menu-item">Save</Menu.Item>
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
    <Menu.Root>
      <Menu.Trigger class="button">View</Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner sideOffset={6}>
          <Menu.Popup class="menu">
            {#each Object.keys(shown) as name (name)}
              <Menu.CheckboxItem
                class="menu-choice"
                checked={shown[name]}
                onCheckedChange={(checked: boolean) => (shown[name] = checked)}
              >
                <Menu.CheckboxItemIndicator class="menu-choice-indicator">
                  <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor">
                    <path d="m2.5 8.5 4 4 7-9" />
                  </svg>
                </Menu.CheckboxItemIndicator>
                <span class="menu-choice-text">{name}</span>
              </Menu.CheckboxItem>
            {/each}
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  </Menubar>
  <p class="muted">Shown: {names.length ? names.join(', ') : 'nothing'}</p>
</div>
