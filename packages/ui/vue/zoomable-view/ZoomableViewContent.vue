<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { ZoomableView as ZoomableViewPrimitive } from '@hamur/ui-vue/zoomable-view'
import { zoomableViewContentClassName } from '../../styles/zoomable-view.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <ZoomableViewPrimitive.Content
    data-slot="zoomable-view-content"
    :class="cn(zoomableViewContentClassName, props.class)"
  >
    <template v-if="$slots.default" #default><slot /></template>
  </ZoomableViewPrimitive.Content>
</template>
