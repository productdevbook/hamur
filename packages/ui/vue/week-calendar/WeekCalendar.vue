<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { WeekCalendar as WeekCalendarPrimitive } from '@hamur/ui-vue/week-calendar'
import { weekCalendarClassName } from '../../styles/week-calendar.ts'
import { cn } from '../../styles/utils.ts'
import WeekCalendarContent from './WeekCalendarContent.vue'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <WeekCalendarPrimitive.Root
    data-slot="week-calendar"
    :class="cn(weekCalendarClassName, props.class)"
  >
    <slot>
      <WeekCalendarContent />
    </slot>
  </WeekCalendarPrimitive.Root>
</template>
