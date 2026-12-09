<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { MonthCalendar as MonthCalendarPrimitive } from '@hamur/ui-vue/month-calendar'
import { monthCalendarViewTriggerClassName } from '../../styles/month-calendar.ts'
import { cn } from '../../styles/utils.ts'
import { buttonVariants } from '../button'

// lucide's ChevronDown, turned over while the year grid shows.
const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <MonthCalendarPrimitive.ViewTrigger
    data-slot="month-calendar-view-trigger"
    :class="
      cn(
        buttonVariants({ variant: 'ghost', size: 'icon-sm' }),
        monthCalendarViewTriggerClassName,
        props.class,
      )
    "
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
      >
        <path d="m6 9 6 6 6-6" />
      </svg>
    </slot>
  </MonthCalendarPrimitive.ViewTrigger>
</template>
