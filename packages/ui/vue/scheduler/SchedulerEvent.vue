<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Scheduler as SchedulerPrimitive } from '@hamur/ui-vue/scheduler'
import type { SchedulerEventData } from '@hamur/ui-vue/scheduler'
import { schedulerEventClassName } from '../../styles/scheduler.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{
  class?: HTMLAttributes['class']
  event: SchedulerEventData
}>()
</script>

<template>
  <SchedulerPrimitive.Event
    :event="event"
    data-slot="scheduler-event"
    :class="cn(schedulerEventClassName, props.class)"
  >
    <slot />
  </SchedulerPrimitive.Event>
</template>
