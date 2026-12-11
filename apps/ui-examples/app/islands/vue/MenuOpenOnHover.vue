<script setup lang="ts">
import { Menu } from '@hamur/ui-vue/menu'
</script>

<template>
  <Menu.Root>
    <Menu.Trigger open-on-hover class="button">
      Add to playlist
      <svg class="caret" width="16" height="16" viewBox="0 0 16 16" fill="currentColor">
        <path d="M12 6H4l4 4.5z" />
      </svg>
    </Menu.Trigger>
    <Menu.Portal>
      <Menu.Positioner :side-offset="8" align="start">
        <Menu.Popup class="menu">
          <Menu.Item class="menu-item">Get Up!</Menu.Item>
          <Menu.Item class="menu-item">Inside Out</Menu.Item>
          <Menu.Item class="menu-item">Night Beats</Menu.Item>
          <Menu.Separator class="menu-separator" />
          <Menu.Item class="menu-item">New playlist…</Menu.Item>
        </Menu.Popup>
      </Menu.Positioner>
    </Menu.Portal>
  </Menu.Root>
</template>
