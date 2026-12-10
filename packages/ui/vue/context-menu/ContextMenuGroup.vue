<script setup lang="ts">
import { ContextMenu as ContextMenuPrimitive } from '@hamur/ui-vue/context-menu'
</script>

<template>
  <ContextMenuPrimitive.Group data-slot="context-menu-group">
    <slot />
  </ContextMenuPrimitive.Group>
</template>
