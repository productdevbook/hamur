<script setup lang="ts">
import { Dialog as DialogPrimitive } from '@hamur/ui-vue/dialog'
</script>

<template>
  <DialogPrimitive.Trigger data-slot="dialog-trigger">
    <slot />
  </DialogPrimitive.Trigger>
</template>
