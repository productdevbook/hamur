<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { h, useSlots } from 'vue'
import { WeekCalendar as WeekCalendarPrimitive } from '@hamur/ui-vue/week-calendar'
import { weekCalendarDayClassName } from '../../styles/week-calendar.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()

const slots = useSlots()

const element = () =>
  h(
    WeekCalendarPrimitive.Day,
    { 'data-slot': 'week-calendar-day', class: cn(weekCalendarDayClassName, props.class) },
    slots,
  )
</script>

<template>
  <component :is="element()" />
</template>
