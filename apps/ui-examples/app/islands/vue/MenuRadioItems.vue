<script setup lang="ts">
import { ref } from 'vue'
import { Menu } from '@hamur/ui-vue/menu'

const value = ref('date')
const options = [
  { value: 'date', label: 'Date' },
  { value: 'name', label: 'Name' },
  { value: 'type', label: 'Type' },
]
</script>

<template>
  <Menu.Root>
    <Menu.Trigger class="button">
      Sort
      <svg class="caret" width="16" height="16" viewBox="0 0 16 16" fill="currentColor">
        <path d="M12 6H4l4 4.5z" />
      </svg>
    </Menu.Trigger>
    <Menu.Portal>
      <Menu.Positioner :side-offset="8" align="start">
        <Menu.Popup class="menu">
          <Menu.RadioGroup v-model:value="value">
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
        </Menu.Popup>
      </Menu.Positioner>
    </Menu.Portal>
  </Menu.Root>
</template>
