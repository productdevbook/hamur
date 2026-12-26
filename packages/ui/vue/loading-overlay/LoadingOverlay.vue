<script setup lang="ts">
import { LoadingOverlay as LoadingOverlayPrimitive } from '@hamur/ui-vue/loading-overlay'
import { loadingOverlayClassName } from '../../styles/loading-overlay.ts'
import { cn } from '../../styles/utils.ts'
import type { HTMLAttributes } from 'vue'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <LoadingOverlayPrimitive.Root
    data-slot="loading-overlay"
    :class="cn(loadingOverlayClassName, props.class)"
  >
    <slot />
  </LoadingOverlayPrimitive.Root>
</template>
