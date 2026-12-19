<script setup lang="ts">
import { computed, reactive } from 'vue'
import { Menu } from '@hamur/ui-vue/menu'
import { Menubar } from '@hamur/ui-vue/menubar'
import { play } from './_play'

const shown = reactive<Record<string, boolean>>({
  'Status bar': true,
  'Line numbers': true,
  'Word wrap': false,
})
const names = computed(() => Object.keys(shown).filter((name) => shown[name]))
</script>

<template>
  <div class="stack">
    <Menubar :style="{ display: 'flex', gap: '4px' }" v-bind="play('Menubar')">
      <Menu.Root>
        <Menu.Trigger class="button">File</Menu.Trigger>
        <Menu.Portal>
          <Menu.Positioner :side-offset="6">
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
          <Menu.Positioner :side-offset="6">
            <Menu.Popup class="menu">
              <Menu.CheckboxItem
                v-for="name in Object.keys(shown)"
                :key="name"
                v-model:checked="shown[name]"
                class="menu-choice"
              >
                <Menu.CheckboxItemIndicator class="menu-choice-indicator">
                  <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor">
                    <path d="m2.5 8.5 4 4 7-9" />
                  </svg>
                </Menu.CheckboxItemIndicator>
                <span class="menu-choice-text">{{ name }}</span>
              </Menu.CheckboxItem>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
    </Menubar>
    <p class="muted">Shown: {{ names.length ? names.join(', ') : 'nothing' }}</p>
  </div>
</template>
