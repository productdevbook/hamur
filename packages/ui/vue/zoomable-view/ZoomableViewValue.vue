<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { ZoomableView as ZoomableViewPrimitive } from '@hamur/ui-vue/zoomable-view'
import { zoomableViewValueClassName } from '../../styles/zoomable-view.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <ZoomableViewPrimitive.Value
    data-slot="zoomable-view-value"
    :class="cn(zoomableViewValueClassName, props.class)"
  >
    <template v-if="$slots.default" #default><slot /></template>
  </ZoomableViewPrimitive.Value>
</template>
