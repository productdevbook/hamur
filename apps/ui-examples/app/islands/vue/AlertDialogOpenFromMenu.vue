<script setup lang="ts">
import { ref } from 'vue'
import { AlertDialog } from '@hamur/ui-vue/alert-dialog'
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
          <!-- Open the alert dialog when the menu item is clicked -->
          <Menu.Item class="menu-item" @click="dialogOpen = true">Delete…</Menu.Item>
        </Menu.Popup>
      </Menu.Positioner>
    </Menu.Portal>
  </Menu.Root>

  <!-- Control the alert dialog state -->
  <AlertDialog.Root :open="dialogOpen" @open-change="(open: boolean) => (dialogOpen = open)">
    <AlertDialog.Portal>
      <AlertDialog.Backdrop class="backdrop" />
      <AlertDialog.Popup class="dialog">
        <div class="dialog-intro">
          <AlertDialog.Title class="dialog-title">Delete playlist?</AlertDialog.Title>
          <AlertDialog.Description class="muted">
            You can't undo this action.
          </AlertDialog.Description>
        </div>
        <div class="actions">
          <AlertDialog.Close class="button">Cancel</AlertDialog.Close>
          <AlertDialog.Close class="button danger">Delete</AlertDialog.Close>
        </div>
      </AlertDialog.Popup>
    </AlertDialog.Portal>
  </AlertDialog.Root>
</template>
