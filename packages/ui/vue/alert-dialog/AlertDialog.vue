<script setup lang="ts">
import { AlertDialog as AlertDialogPrimitive } from '@hamur/ui-vue/alert-dialog'
</script>

<template>
  <AlertDialogPrimitive.Root v-slot="slotProps">
    <slot v-bind="slotProps" />
  </AlertDialogPrimitive.Root>
</template>
