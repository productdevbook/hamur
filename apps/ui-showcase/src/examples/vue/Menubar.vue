<script setup lang="ts">
import { Menu } from '@hamur/ui-vue/menu'
import { Menubar } from '@hamur/ui-vue/menubar'
import { play } from '../play'

const menus = [
  { label: 'File', items: ['New file', 'Open...', 'Save'] },
  { label: 'Edit', items: ['Undo', 'Redo', 'Cut', 'Copy', 'Paste'] },
  { label: 'View', items: ['Zoom in', 'Zoom out', 'Full screen'] },
]
</script>

<template>
  <Menubar :style="{ display: 'flex', gap: '4px' }" v-bind="play('Menubar')">
    <Menu.Root v-for="menu in menus" :key="menu.label">
      <Menu.Trigger class="button">{{ menu.label }}</Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner :side-offset="6">
          <Menu.Popup class="menu">
            <Menu.Item v-for="item in menu.items" :key="item" class="menu-item">
              {{ item }}
            </Menu.Item>
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  </Menubar>
</template>
