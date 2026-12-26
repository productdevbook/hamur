<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { ZoomableView as ZoomableViewPrimitive } from '@hamur/ui-vue/zoomable-view'
import { zoomableViewClassName } from '../../styles/zoomable-view.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <ZoomableViewPrimitive.Root
    data-slot="zoomable-view"
    :class="cn(zoomableViewClassName, props.class)"
  >
    <template v-if="$slots.default" #default><slot /></template>
  </ZoomableViewPrimitive.Root>
</template>
