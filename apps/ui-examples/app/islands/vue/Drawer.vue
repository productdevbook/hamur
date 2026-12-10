<script setup lang="ts">
import { Drawer } from '@hamur/ui-vue/drawer'
import { play } from './_play'
</script>

<template>
  <Drawer.Root swipe-direction="right" v-bind="play('Root')">
    <Drawer.Trigger class="button" v-bind="play('Trigger')">Open drawer</Drawer.Trigger>
    <Drawer.Portal v-bind="play('Portal')">
      <Drawer.Backdrop class="backdrop drawer-backdrop" v-bind="play('Backdrop')" />
      <Drawer.Viewport class="drawer-viewport" v-bind="play('Viewport')">
        <Drawer.Popup class="drawer" v-bind="play('Popup')">
          <Drawer.Content v-bind="play('Content')">
            <Drawer.Title class="dialog-title" v-bind="play('Title')">Filters</Drawer.Title>
            <Drawer.Description class="muted" v-bind="play('Description')">
              Narrow the list down. Swipe right or press Esc to close.
            </Drawer.Description>
            <div class="actions">
              <Drawer.Close class="button" v-bind="play('Close')">Done</Drawer.Close>
            </div>
          </Drawer.Content>
        </Drawer.Popup>
      </Drawer.Viewport>
    </Drawer.Portal>
  </Drawer.Root>
</template>
