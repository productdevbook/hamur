<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Scheduler as SchedulerPrimitive } from '@hamur/ui-vue/scheduler'
import type { SchedulerEventData } from '@hamur/ui-vue/scheduler'
import { schedulerResizeHandleClassName } from '../../styles/scheduler.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{
  class?: HTMLAttributes['class']
  event: SchedulerEventData
  edge: 'start' | 'end'
}>()
</script>

<template>
  <SchedulerPrimitive.ResizeHandle
    :event="event"
    :edge="edge"
    data-slot="scheduler-resize-handle"
    :class="cn(schedulerResizeHandleClassName, props.class)"
  >
    <slot />
  </SchedulerPrimitive.ResizeHandle>
</template>
