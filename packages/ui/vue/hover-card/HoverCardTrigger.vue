<script setup lang="ts">
import { PreviewCard as PreviewCardPrimitive } from '@hamur/ui-vue/preview-card'
</script>

<template>
  <PreviewCardPrimitive.Trigger data-slot="hover-card-trigger">
    <slot />
  </PreviewCardPrimitive.Trigger>
</template>
