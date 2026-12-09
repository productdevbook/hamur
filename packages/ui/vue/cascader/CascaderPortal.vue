<script setup lang="ts">
import { Cascader as CascaderPrimitive } from '@hamur/ui-vue/cascader'
</script>

<template>
  <CascaderPrimitive.Portal data-slot="cascader-portal">
    <slot />
  </CascaderPrimitive.Portal>
</template>
