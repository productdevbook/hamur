<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Scheduler as SchedulerPrimitive } from '@hamur/ui-vue/scheduler'
import { schedulerAgendaDayClassName } from '../../styles/scheduler.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{
  class?: HTMLAttributes['class']
  date: string
}>()
</script>

<template>
  <SchedulerPrimitive.AgendaDay
    :date="date"
    data-slot="scheduler-agenda-day"
    :class="cn(schedulerAgendaDayClassName, props.class)"
  >
    <slot />
  </SchedulerPrimitive.AgendaDay>
</template>
