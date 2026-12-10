<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { WeekCalendar as WeekCalendarPrimitive, type Week } from '@hamur/ui-vue/week-calendar'
import { weekCalendarRowClassName } from '../../styles/week-calendar.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class']; value: Week['start'] }>()
</script>

<template>
  <WeekCalendarPrimitive.Row
    v-slot="state"
    data-slot="week-calendar-row"
    :value="props.value"
    :class="cn(weekCalendarRowClassName, props.class)"
  >
    <slot v-bind="state" />
  </WeekCalendarPrimitive.Row>
</template>
