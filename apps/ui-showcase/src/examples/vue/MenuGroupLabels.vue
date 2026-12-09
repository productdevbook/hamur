<script setup lang="ts">
import { reactive, ref } from 'vue'
import { Menu } from '@hamur/ui-vue/menu'

const value = ref('date')
const options = [
  { value: 'date', label: 'Date' },
  { value: 'name', label: 'Name' },
  { value: 'type', label: 'Type' },
]
const shown = reactive<Record<string, boolean>>({ Minimap: true, Search: true, Sidebar: false })
</script>

<template>
  <Menu.Root>
    <Menu.Trigger class="button">
      View
      <svg class="caret" width="16" height="16" viewBox="0 0 16 16" fill="currentColor">
        <path d="M12 6H4l4 4.5z" />
      </svg>
    </Menu.Trigger>
    <Menu.Portal>
      <Menu.Positioner :side-offset="8" align="start">
        <Menu.Popup class="menu">
          <Menu.RadioGroup v-model:value="value">
            <Menu.GroupLabel class="menu-label">Sort</Menu.GroupLabel>
            <Menu.RadioItem
              v-for="option in options"
              :key="option.value"
              class="menu-choice"
              :value="option.value"
            >
              <Menu.RadioItemIndicator class="menu-choice-indicator">
                <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor">
                  <path d="m2.5 8.5 4 4 7-9" />
                </svg>
              </Menu.RadioItemIndicator>
              <span class="menu-choice-text">{{ option.label }}</span>
            </Menu.RadioItem>
          </Menu.RadioGroup>

          <Menu.Separator class="menu-separator" />

          <Menu.Group>
            <Menu.GroupLabel class="menu-label">Workspace</Menu.GroupLabel>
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
          </Menu.Group>
        </Menu.Popup>
      </Menu.Positioner>
    </Menu.Portal>
  </Menu.Root>
</template>
