<script setup lang="ts">
import { Popover as PopoverPrimitive } from '@hamur/ui-vue/popover'
</script>

<template>
  <PopoverPrimitive.Root v-slot="slotProps">
    <slot v-bind="slotProps" />
  </PopoverPrimitive.Root>
</template>
