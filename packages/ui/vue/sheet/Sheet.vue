<script setup lang="ts">
import { Dialog as SheetPrimitive } from '@hamur/ui-vue/dialog'
</script>

<template>
  <SheetPrimitive.Root v-slot="slotProps">
    <slot v-bind="slotProps" />
  </SheetPrimitive.Root>
</template>
