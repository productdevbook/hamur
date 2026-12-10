<script setup lang="ts">
import { Tooltip as TooltipPrimitive } from '@hamur/ui-vue/tooltip'
</script>

<template>
  <TooltipPrimitive.Trigger data-slot="tooltip-trigger">
    <slot />
  </TooltipPrimitive.Trigger>
</template>
