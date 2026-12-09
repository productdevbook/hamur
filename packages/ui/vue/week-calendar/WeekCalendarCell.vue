<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { WeekCalendar as WeekCalendarPrimitive, type Week } from '@hamur/ui-vue/week-calendar'
import { weekCalendarCellClassName } from '../../styles/week-calendar.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class']; date: Week['start'] }>()
</script>

<template>
  <WeekCalendarPrimitive.Cell
    v-slot="state"
    data-slot="week-calendar-cell"
    :date="props.date"
    :class="cn(weekCalendarCellClassName, props.class)"
  >
    <slot v-bind="state" />
  </WeekCalendarPrimitive.Cell>
</template>
