<script setup lang="ts">
import { FloatingPanel as FloatingPanelPrimitive } from '@hamur/ui-vue/floating-panel'
</script>

<template>
  <FloatingPanelPrimitive.Trigger data-slot="floating-panel-trigger">
    <slot />
  </FloatingPanelPrimitive.Trigger>
</template>
