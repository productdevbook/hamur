<script setup lang="ts">
import { Popconfirm as PopconfirmPrimitive } from '@hamur/ui-vue/popconfirm'
</script>

<template>
  <PopconfirmPrimitive.Trigger data-slot="popconfirm-trigger">
    <slot />
  </PopconfirmPrimitive.Trigger>
</template>
