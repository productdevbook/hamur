<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { h, useSlots } from 'vue'
import { WeekCalendar as WeekCalendarPrimitive } from '@hamur/ui-vue/week-calendar'
import { weekCalendarHeadingClassName } from '../../styles/week-calendar.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()

const slots = useSlots()

const element = () =>
  h(
    WeekCalendarPrimitive.Heading,
    { 'data-slot': 'week-calendar-heading', class: cn(weekCalendarHeadingClassName, props.class) },
    slots,
  )
</script>

<template>
  <component :is="element()" />
</template>
