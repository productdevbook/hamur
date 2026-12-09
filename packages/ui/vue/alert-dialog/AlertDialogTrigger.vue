<script setup lang="ts">
import { AlertDialog as AlertDialogPrimitive } from '@hamur/ui-vue/alert-dialog'
</script>

<template>
  <AlertDialogPrimitive.Trigger data-slot="alert-dialog-trigger">
    <slot />
  </AlertDialogPrimitive.Trigger>
</template>
