<script setup lang="ts">
import { Splitter as SplitterPrimitive } from '@hamur/ui-vue/splitter'
</script>

<template>
  <SplitterPrimitive.Panel data-slot="resizable-panel">
    <slot />
  </SplitterPrimitive.Panel>
</template>
