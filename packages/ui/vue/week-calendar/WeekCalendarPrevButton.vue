<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { WeekCalendar as WeekCalendarPrimitive } from '@hamur/ui-vue/week-calendar'
import {
  weekCalendarNavButtonClassName,
  weekCalendarNavIconClassName,
} from '../../styles/week-calendar.ts'
import { cn } from '../../styles/utils.ts'
import { buttonVariants } from '../button'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <WeekCalendarPrimitive.PrevButton
    data-slot="week-calendar-prev-button"
    :class="cn(buttonVariants({ variant: 'ghost' }), weekCalendarNavButtonClassName, props.class)"
  >
    <slot>
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
        :class="weekCalendarNavIconClassName"
      >
        <path d="m15 18-6-6 6-6" />
      </svg>
    </slot>
  </WeekCalendarPrimitive.PrevButton>
</template>
