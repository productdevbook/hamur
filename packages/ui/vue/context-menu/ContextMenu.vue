<script setup lang="ts">
import { ContextMenu as ContextMenuPrimitive } from '@hamur/ui-vue/context-menu'
</script>

<template>
  <ContextMenuPrimitive.Root v-slot="slotProps">
    <slot v-bind="slotProps" />
  </ContextMenuPrimitive.Root>
</template>
