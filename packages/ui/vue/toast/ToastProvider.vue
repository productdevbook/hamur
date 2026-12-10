<script setup lang="ts">
import { Toast as ToastPrimitive } from '@hamur/ui-vue/toast'
</script>

<template>
  <ToastPrimitive.Provider>
    <slot />
  </ToastPrimitive.Provider>
</template>
