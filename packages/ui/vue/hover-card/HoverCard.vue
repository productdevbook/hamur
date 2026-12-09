<script setup lang="ts">
import { PreviewCard as PreviewCardPrimitive } from '@hamur/ui-vue/preview-card'
</script>

<template>
  <PreviewCardPrimitive.Root v-slot="slotProps">
    <slot v-bind="slotProps" />
  </PreviewCardPrimitive.Root>
</template>
