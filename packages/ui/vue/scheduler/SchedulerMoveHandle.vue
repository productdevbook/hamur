<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Scheduler as SchedulerPrimitive } from '@hamur/ui-vue/scheduler'
import type { SchedulerEventData } from '@hamur/ui-vue/scheduler'
import {
  schedulerMoveHandleClassName,
  schedulerMoveHandleIconClassName,
} from '../../styles/scheduler.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{
  class?: HTMLAttributes['class']
  event: SchedulerEventData
}>()
</script>

<template>
  <SchedulerPrimitive.MoveHandle
    :event="event"
    data-slot="scheduler-move-handle"
    :class="cn(schedulerMoveHandleClassName, props.class)"
  >
    <slot>
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
        :class="schedulerMoveHandleIconClassName"
      >
        <circle cx="9" cy="12" r="1" />
        <circle cx="9" cy="5" r="1" />
        <circle cx="9" cy="19" r="1" />
        <circle cx="15" cy="12" r="1" />
        <circle cx="15" cy="5" r="1" />
        <circle cx="15" cy="19" r="1" />
      </svg>
    </slot>
  </SchedulerPrimitive.MoveHandle>
</template>
