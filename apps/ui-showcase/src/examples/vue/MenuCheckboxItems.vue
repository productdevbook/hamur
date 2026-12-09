<script setup lang="ts">
import { reactive } from 'vue'
import { Menu } from '@hamur/ui-vue/menu'

const shown = reactive<Record<string, boolean>>({ Minimap: true, Search: true, Sidebar: false })
</script>

<template>
  <Menu.Root>
    <Menu.Trigger class="button">
      Workspace
      <svg class="caret" width="16" height="16" viewBox="0 0 16 16" fill="currentColor">
        <path d="M12 6H4l4 4.5z" />
      </svg>
    </Menu.Trigger>
    <Menu.Portal>
      <Menu.Positioner :side-offset="8" align="start">
        <Menu.Popup class="menu">
          <Menu.CheckboxItem
            v-for="label in Object.keys(shown)"
            :key="label"
            v-model:checked="shown[label]"
            class="menu-choice"
          >
            <Menu.CheckboxItemIndicator class="menu-choice-indicator">
              <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor">
                <path d="m2.5 8.5 4 4 7-9" />
              </svg>
            </Menu.CheckboxItemIndicator>
            <span class="menu-choice-text">{{ label }}</span>
          </Menu.CheckboxItem>
        </Menu.Popup>
      </Menu.Positioner>
    </Menu.Portal>
  </Menu.Root>
</template>
