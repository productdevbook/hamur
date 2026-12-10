<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { SegmentGroup as SegmentGroupPrimitive } from '@hamur/ui-vue/segment-group'
import { segmentGroupItemClassName } from '../../styles/segment-group.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class']; value: unknown }>()
</script>

<template>
  <SegmentGroupPrimitive.Item
    :value="value"
    data-slot="segment-group-item"
    :class="cn(segmentGroupItemClassName, props.class)"
  >
    <slot />
  </SegmentGroupPrimitive.Item>
</template>
