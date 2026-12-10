<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Calendar as CalendarPrimitive } from '@hamur/ui-vue/calendar'
import { calendarViewTriggerClassName } from '../../styles/calendar.ts'
import { cn } from '../../styles/utils.ts'
import { buttonVariants } from '../button'

// lucide's ChevronDown, turned over while a month or year grid shows.
const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <CalendarPrimitive.ViewTrigger
    data-slot="calendar-view-trigger"
    :class="
      cn(
        buttonVariants({ variant: 'ghost', size: 'icon-sm' }),
        calendarViewTriggerClassName,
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
  </CalendarPrimitive.ViewTrigger>
</template>
