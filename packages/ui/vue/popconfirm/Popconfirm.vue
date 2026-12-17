<script setup lang="ts">
import { Popconfirm as PopconfirmPrimitive } from '@hamur/ui-vue/popconfirm'
</script>

<template>
  <PopconfirmPrimitive.Root v-slot="slotProps">
    <slot v-bind="slotProps" />
  </PopconfirmPrimitive.Root>
</template>
