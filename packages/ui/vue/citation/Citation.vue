<script setup lang="ts">
import { Citation as CitationPrimitive } from '@hamur/ui-vue/citation'
</script>
<template>
  <CitationPrimitive.Root v-slot="slotProps"><slot v-bind="slotProps" /></CitationPrimitive.Root>
</template>
