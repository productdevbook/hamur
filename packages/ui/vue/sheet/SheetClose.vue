<script setup lang="ts">
import { Dialog as SheetPrimitive } from '@hamur/ui-vue/dialog'
</script>

<template>
  <SheetPrimitive.Close v-slot="slotProps" data-slot="sheet-close">
    <slot v-bind="slotProps" />
  </SheetPrimitive.Close>
</template>
