<script setup lang="ts">
import { ref } from 'vue'
import { Dialog } from '@hamur/ui-vue/dialog'
import { Menu } from '@hamur/ui-vue/menu'

const dialogOpen = ref(false)
</script>

<template>
  <Menu.Root>
    <Menu.Trigger class="button">
      Playlist
      <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor" class="icon">
        <path d="M12 6H4l4 4.5z" />
      </svg>
    </Menu.Trigger>
    <Menu.Portal>
      <Menu.Positioner :side-offset="8" align="start">
        <Menu.Popup class="menu">
          <Menu.Item class="menu-item">Play</Menu.Item>
          <Menu.Item class="menu-item">Share</Menu.Item>
          <Menu.Separator class="menu-separator" />
          <!-- Open the dialog when the menu item is clicked -->
          <Menu.Item class="menu-item" @click="dialogOpen = true">Details…</Menu.Item>
        </Menu.Popup>
      </Menu.Positioner>
    </Menu.Portal>
  </Menu.Root>

  <!-- Control the dialog state -->
  <Dialog.Root :open="dialogOpen" @open-change="(open: boolean) => (dialogOpen = open)">
    <Dialog.Portal>
      <Dialog.Backdrop class="backdrop" />
      <Dialog.Popup class="dialog">
        <div class="dialog-intro">
          <Dialog.Title class="dialog-title">Playlist details</Dialog.Title>
          <Dialog.Description class="muted">
            This playlist contains 24 songs and was last updated today.
          </Dialog.Description>
        </div>
        <div class="actions">
          <Dialog.Close class="button">Close</Dialog.Close>
        </div>
      </Dialog.Popup>
    </Dialog.Portal>
  </Dialog.Root>
</template>
