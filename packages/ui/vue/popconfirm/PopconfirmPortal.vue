<script setup lang="ts">
import { Popconfirm as PopconfirmPrimitive } from '@hamur/ui-vue/popconfirm'
</script>

<template>
  <PopconfirmPrimitive.Portal>
    <slot />
  </PopconfirmPrimitive.Portal>
</template>
