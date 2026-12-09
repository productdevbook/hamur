<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Scheduler as SchedulerPrimitive } from '@hamur/ui-vue/scheduler'
import { schedulerAgendaHeadingClassName } from '../../styles/scheduler.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <SchedulerPrimitive.AgendaHeading
    data-slot="scheduler-agenda-heading"
    :class="cn(schedulerAgendaHeadingClassName, props.class)"
  >
    <template v-if="$slots.default" #default>
      <slot />
    </template>
  </SchedulerPrimitive.AgendaHeading>
</template>
