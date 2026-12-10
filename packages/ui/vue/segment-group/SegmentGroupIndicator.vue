<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { SegmentGroup as SegmentGroupPrimitive } from '@hamur/ui-vue/segment-group'
import { segmentGroupIndicatorClassName } from '../../styles/segment-group.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <SegmentGroupPrimitive.Indicator
    data-slot="segment-group-indicator"
    :class="cn(segmentGroupIndicatorClassName, props.class)"
  >
    <slot />
  </SegmentGroupPrimitive.Indicator>
</template>
