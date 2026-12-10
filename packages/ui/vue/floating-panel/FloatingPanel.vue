<script setup lang="ts">
import { FloatingPanel as FloatingPanelPrimitive } from '@hamur/ui-vue/floating-panel'
</script>

<template>
  <FloatingPanelPrimitive.Root v-slot="slotProps">
    <slot v-bind="slotProps" />
  </FloatingPanelPrimitive.Root>
</template>
