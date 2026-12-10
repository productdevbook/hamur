<script setup lang="ts">
import { Menu } from '@hamur/ui-vue/menu'

const sideOffset = ({ side }: { side: string }) => (side === 'top' ? 12 : 8)
</script>

<template>
  <Menu.Root>
    <Menu.Trigger class="button">
      Song
      <svg class="caret" width="16" height="16" viewBox="0 0 16 16" fill="currentColor">
        <path d="M12 6H4l4 4.5z" />
      </svg>
    </Menu.Trigger>
    <Menu.Portal>
      <Menu.Positioner :side-offset="sideOffset">
        <Menu.Popup class="menu">
          <Menu.Arrow class="arrow" />
          <Menu.Item class="menu-item">Add to Library</Menu.Item>
          <Menu.Item class="menu-item">Add to Playlist</Menu.Item>
          <Menu.Separator class="menu-separator" />
          <Menu.Item class="menu-item">Play Next</Menu.Item>
          <Menu.Item class="menu-item">Play Last</Menu.Item>
          <Menu.Separator class="menu-separator" />
          <Menu.Item class="menu-item">Favorite</Menu.Item>
          <Menu.Item class="menu-item">Share</Menu.Item>
        </Menu.Popup>
      </Menu.Positioner>
    </Menu.Portal>
  </Menu.Root>
</template>
