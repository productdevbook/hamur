<script setup lang="ts">
import { LoadingOverlay as LoadingOverlayPrimitive } from '@hamur/ui-vue/loading-overlay'
import { loadingOverlayOverlayClassName } from '../../styles/loading-overlay.ts'
import { cn } from '../../styles/utils.ts'
import type { HTMLAttributes } from 'vue'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <LoadingOverlayPrimitive.Overlay
    data-slot="loading-overlay-overlay"
    :class="cn(loadingOverlayOverlayClassName, props.class)"
  >
    <slot />
  </LoadingOverlayPrimitive.Overlay>
</template>
