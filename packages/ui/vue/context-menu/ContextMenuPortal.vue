<script setup lang="ts">
import { ContextMenu as ContextMenuPrimitive } from '@hamur/ui-vue/context-menu'
</script>

<template>
  <ContextMenuPrimitive.Portal data-slot="context-menu-portal">
    <slot />
  </ContextMenuPrimitive.Portal>
</template>
