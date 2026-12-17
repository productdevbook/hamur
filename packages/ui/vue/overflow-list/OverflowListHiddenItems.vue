<script setup lang="ts">
import { OverflowList as OverflowListPrimitive } from '@hamur/ui-vue/overflow-list'
</script>

<template>
  <OverflowListPrimitive.HiddenItems v-slot="entry">
    <slot v-bind="entry" />
  </OverflowListPrimitive.HiddenItems>
</template>
