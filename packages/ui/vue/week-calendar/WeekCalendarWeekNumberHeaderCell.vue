<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { WeekCalendar as WeekCalendarPrimitive } from '@hamur/ui-vue/week-calendar'
import { weekCalendarWeekNumberHeaderCellClassName } from '../../styles/week-calendar.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <WeekCalendarPrimitive.WeekNumberHeaderCell
    data-slot="week-calendar-week-number-header-cell"
    :class="cn(weekCalendarWeekNumberHeaderCellClassName, props.class)"
  >
    <slot>Wk</slot>
  </WeekCalendarPrimitive.WeekNumberHeaderCell>
</template>
