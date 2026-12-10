<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Scheduler as SchedulerPrimitive } from '@hamur/ui-vue/scheduler'
import { schedulerAgendaClassName } from '../../styles/scheduler.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <SchedulerPrimitive.Agenda
    data-slot="scheduler-agenda"
    :class="cn(schedulerAgendaClassName, props.class)"
  >
    <template #default="agenda">
      <slot v-bind="agenda" />
    </template>
  </SchedulerPrimitive.Agenda>
</template>
