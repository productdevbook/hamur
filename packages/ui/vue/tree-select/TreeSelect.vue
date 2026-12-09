<script setup lang="ts">
import { TreeSelect as TreeSelectPrimitive } from '@hamur/ui-vue/tree-select'

// No shadcn item: one name per Base UI part (BN-331, question 10). The app writes the popup as
// `TreeSelectPortal` > `TreeSelectPositioner` > `TreeSelectPopup`, as the headless anatomy has
// it; `v-model:value`, `v-model:open` and every Base UI prop fall through.
</script>

<template>
  <TreeSelectPrimitive.Root>
    <slot />
  </TreeSelectPrimitive.Root>
</template>
