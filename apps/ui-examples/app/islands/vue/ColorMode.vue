<script lang="ts">
import { createColorMode, useColorMode, type ColorModePreference } from '@hamur/ui-vue/color-mode'

const colorMode = createColorMode({ storageKey: 'color-mode-menu', darkClass: null })
</script>

<script setup lang="ts">
import { Menu } from '@hamur/ui-vue/menu'

const choices: { value: ColorModePreference; label: string }[] = [
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
  { value: 'system', label: 'System' },
]
const { preference, mode, forced, setPreference } = useColorMode(colorMode)
</script>

<template>
  <div class="stack">
    <div>
      <Menu.Root>
        <Menu.Trigger class="button" :disabled="forced">
          Color mode
          <svg class="caret" width="16" height="16" viewBox="0 0 16 16" fill="currentColor">
            <path d="M12 6H4l4 4.5z" />
          </svg>
        </Menu.Trigger>
        <Menu.Portal>
          <Menu.Positioner :side-offset="8" align="start">
            <Menu.Popup class="menu">
              <Menu.RadioGroup :value="preference" @value-change="setPreference">
                <Menu.RadioItem
                  v-for="choice in choices"
                  :key="choice.value"
                  class="menu-choice"
                  :value="choice.value"
                  close-on-click
                >
                  <Menu.RadioItemIndicator class="menu-choice-indicator">
                    <svg
                      width="16"
                      height="16"
                      viewBox="0 0 16 16"
                      fill="none"
                      stroke="currentColor"
                    >
                      <path d="m2.5 8.5 4 4 7-9" />
                    </svg>
                  </Menu.RadioItemIndicator>
                  <span class="menu-choice-text">{{ choice.label }}</span>
                </Menu.RadioItem>
              </Menu.RadioGroup>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
    </div>
    <p class="color-mode-card" :data-mode="mode">
      {{ mode ? `Showing ${mode} mode` : 'Waiting for the system setting' }}
    </p>
  </div>
</template>
