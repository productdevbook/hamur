<script setup lang="ts">
import { Tooltip as TooltipPrimitive } from '@hamur/ui-vue/tooltip'
</script>

<template>
  <TooltipPrimitive.Root v-slot="slotProps">
    <slot v-bind="slotProps" />
  </TooltipPrimitive.Root>
</template>
