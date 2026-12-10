<script setup lang="ts">
import { Drawer } from '@hamur/ui-vue/drawer'
</script>

<template>
  <Drawer.Root swipe-direction="right" :modal="false" disable-pointer-dismissal>
    <Drawer.Trigger class="button">Open non-modal drawer</Drawer.Trigger>
    <Drawer.Portal>
      <Drawer.Viewport class="drawer-viewport">
        <Drawer.Popup class="drawer">
          <Drawer.Content>
            <Drawer.Title class="dialog-title">Non-modal drawer</Drawer.Title>
            <Drawer.Description class="muted">
              This drawer does not trap focus and ignores outside clicks. Use the close button or
              swipe to dismiss it.
            </Drawer.Description>
            <div class="actions">
              <Drawer.Close class="button">Close</Drawer.Close>
            </div>
          </Drawer.Content>
        </Drawer.Popup>
      </Drawer.Viewport>
    </Drawer.Portal>
  </Drawer.Root>
</template>
