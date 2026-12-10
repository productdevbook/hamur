<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { h, useSlots } from 'vue'
import { WeekCalendar as WeekCalendarPrimitive } from '@hamur/ui-vue/week-calendar'
import { weekCalendarWeekdayClassName } from '../../styles/week-calendar.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class']; weekday: number }>()

const slots = useSlots()

const element = () =>
  h(
    WeekCalendarPrimitive.HeaderCell,
    {
      'data-slot': 'week-calendar-weekday',
      weekday: props.weekday,
      class: cn(weekCalendarWeekdayClassName, props.class),
    },
    slots,
  )
</script>

<template>
  <component :is="element()" />
</template>
