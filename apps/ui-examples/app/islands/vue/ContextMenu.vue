<script setup lang="ts">
import { ContextMenu } from '@hamur/ui-vue/context-menu'
import { play } from './_play'

</script>

<template>
  <ContextMenu.Root v-bind="play('Root')">
    <ContextMenu.Trigger class="context-area" v-bind="play('Trigger')"
      >Right click here</ContextMenu.Trigger
    >
    <ContextMenu.Portal v-bind="play('Portal')">
      <ContextMenu.Positioner v-bind="play('Positioner')">
        <ContextMenu.Popup class="menu" v-bind="play('Popup')">
          <ContextMenu.Item class="menu-item" v-bind="play('Item')">Back</ContextMenu.Item>
          <ContextMenu.Item class="menu-item" v-bind="play('Item')">Forward</ContextMenu.Item>
          <ContextMenu.Item class="menu-item" v-bind="play('Item')">Reload</ContextMenu.Item>
          <ContextMenu.Item class="menu-item" v-bind="play('Item')">Save as...</ContextMenu.Item>
        </ContextMenu.Popup>
      </ContextMenu.Positioner>
    </ContextMenu.Portal>
  </ContextMenu.Root>
</template>
