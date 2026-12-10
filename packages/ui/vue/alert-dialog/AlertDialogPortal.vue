<script setup lang="ts">
import { AlertDialog as AlertDialogPrimitive } from '@hamur/ui-vue/alert-dialog'
</script>

<template>
  <AlertDialogPrimitive.Portal data-slot="alert-dialog-portal">
    <slot />
  </AlertDialogPrimitive.Portal>
</template>
