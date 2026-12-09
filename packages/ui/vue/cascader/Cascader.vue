<script setup lang="ts">
import { Cascader as CascaderPrimitive } from '@hamur/ui-vue/cascader'

// No shadcn item: one name per Base UI part (BN-331, question 10). The app writes the popup as
// `CascaderPortal` > `CascaderPositioner` > `CascaderPopup`, as the headless anatomy has it, or
// the Columns alone inline; `v-model:value`, `v-model:open`, `v-model:input-value` and every Base
// UI prop fall through.
</script>

<template>
  <CascaderPrimitive.Root>
    <slot />
  </CascaderPrimitive.Root>
</template>
