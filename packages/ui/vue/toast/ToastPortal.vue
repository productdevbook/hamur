<script setup lang="ts">
import { Toast as ToastPrimitive } from '@hamur/ui-vue/toast'
</script>

<template>
  <ToastPrimitive.Portal data-slot="toast-portal">
    <slot />
  </ToastPrimitive.Portal>
</template>
