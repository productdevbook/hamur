<script setup lang="ts">
import { Dialog as DialogPrimitive } from '@hamur/ui-vue/dialog'
</script>

<template>
  <DialogPrimitive.Portal data-slot="dialog-portal">
    <slot />
  </DialogPrimitive.Portal>
</template>
