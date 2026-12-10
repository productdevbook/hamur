<script setup lang="ts">
import { Tooltip as TooltipPrimitive } from '@hamur/ui-vue/tooltip'

// Opens without a delay by default, as base-vega's provider; the other props fall through.
withDefaults(defineProps<{ delay?: number }>(), { delay: 0 })
</script>

<template>
  <TooltipPrimitive.Provider :delay="delay">
    <slot />
  </TooltipPrimitive.Provider>
</template>
