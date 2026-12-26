<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { ZoomableView as ZoomableViewPrimitive } from '@hamur/ui-vue/zoomable-view'
import { zoomableViewViewportClassName } from '../../styles/zoomable-view.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <ZoomableViewPrimitive.Viewport
    data-slot="zoomable-view-viewport"
    :class="cn(zoomableViewViewportClassName, props.class)"
  >
    <template v-if="$slots.default" #default><slot /></template>
  </ZoomableViewPrimitive.Viewport>
</template>
