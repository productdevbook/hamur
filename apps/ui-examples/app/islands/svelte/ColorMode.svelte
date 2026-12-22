<script lang="ts" module>
  import { createColorMode, useColorMode, type ColorModePreference } from '@hamur/ui-svelte/color-mode'

  const colorMode = createColorMode({ storageKey: 'color-mode-menu', darkClass: null })
</script>

<script lang="ts">
  import { Menu } from '@hamur/ui-svelte/menu'

  const choices: { value: ColorModePreference; label: string }[] = [
    { value: 'light', label: 'Light' },
    { value: 'dark', label: 'Dark' },
    { value: 'system', label: 'System' },
  ]
  const color = useColorMode(colorMode)
</script>

<div class="stack">
  <div>
    <Menu.Root>
      <Menu.Trigger class="button" disabled={color.forced}>
        Color mode
        <svg class="caret" width="16" height="16" viewBox="0 0 16 16" fill="currentColor">
          <path d="M12 6H4l4 4.5z" />
        </svg>
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner sideOffset={8} align="start">
          <Menu.Popup class="menu">
            <Menu.RadioGroup value={color.preference} onValueChange={color.setPreference}>
              {#each choices as choice (choice.value)}
                <Menu.RadioItem class="menu-choice" value={choice.value} closeOnClick>
                  <Menu.RadioItemIndicator class="menu-choice-indicator">
                    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor">
                      <path d="m2.5 8.5 4 4 7-9" />
                    </svg>
                  </Menu.RadioItemIndicator>
                  <span class="menu-choice-text">{choice.label}</span>
                </Menu.RadioItem>
              {/each}
            </Menu.RadioGroup>
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  </div>
  <p class="color-mode-card" data-mode={color.mode}>
    {color.mode ? `Showing ${color.mode} mode` : 'Waiting for the system setting'}
  </p>
</div>
