<script setup lang="ts">
import { LoadingOverlay as LoadingOverlayPrimitive } from '@hamur/ui-vue/loading-overlay'
import { loadingOverlayContentClassName } from '../../styles/loading-overlay.ts'
import { cn } from '../../styles/utils.ts'
import type { HTMLAttributes } from 'vue'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <LoadingOverlayPrimitive.Content
    data-slot="loading-overlay-content"
    :class="cn(loadingOverlayContentClassName, props.class)"
  >
    <slot />
  </LoadingOverlayPrimitive.Content>
</template>
