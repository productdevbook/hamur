<script setup lang="ts">
import { Popover as PopoverPrimitive } from '@hamur/ui-vue/popover'
</script>

<template>
  <PopoverPrimitive.Trigger data-slot="popover-trigger">
    <slot />
  </PopoverPrimitive.Trigger>
</template>
