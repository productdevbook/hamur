<script setup lang="ts">
import { ContextMenu as ContextMenuPrimitive } from '@hamur/ui-vue/context-menu'
</script>

<template>
  <ContextMenuPrimitive.RadioGroup data-slot="context-menu-radio-group">
    <slot />
  </ContextMenuPrimitive.RadioGroup>
</template>
