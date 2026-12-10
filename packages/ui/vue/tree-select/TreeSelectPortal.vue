<script setup lang="ts">
import { TreeSelect as TreeSelectPrimitive } from '@hamur/ui-vue/tree-select'
</script>

<template>
  <TreeSelectPrimitive.Portal data-slot="tree-select-portal">
    <slot />
  </TreeSelectPrimitive.Portal>
</template>
