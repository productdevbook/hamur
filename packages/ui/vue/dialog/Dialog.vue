<script setup lang="ts">
import { Dialog as DialogPrimitive } from '@hamur/ui-vue/dialog'
</script>

<template>
  <DialogPrimitive.Root v-slot="slotProps">
    <slot v-bind="slotProps" />
  </DialogPrimitive.Root>
</template>
