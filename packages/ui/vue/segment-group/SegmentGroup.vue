<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { SegmentGroup as SegmentGroupPrimitive } from '@hamur/ui-vue/segment-group'
import { segmentGroupClassName } from '../../styles/segment-group.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <SegmentGroupPrimitive.Root
    data-slot="segment-group"
    :class="cn(segmentGroupClassName, props.class)"
  >
    <slot />
  </SegmentGroupPrimitive.Root>
</template>
