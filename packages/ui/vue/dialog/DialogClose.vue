<script setup lang="ts">
import { Dialog as DialogPrimitive } from '@hamur/ui-vue/dialog'
</script>

<template>
  <DialogPrimitive.Close v-slot="slotProps" data-slot="dialog-close">
    <slot v-bind="slotProps" />
  </DialogPrimitive.Close>
</template>
