<script setup lang="ts">
import { FloatingPanel as FloatingPanelPrimitive } from '@hamur/ui-vue/floating-panel'
</script>

<template>
  <FloatingPanelPrimitive.Portal data-slot="floating-panel-portal">
    <slot />
  </FloatingPanelPrimitive.Portal>
</template>
