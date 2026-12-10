<script setup lang="ts">
import type { VariantProps } from 'class-variance-authority'
import type { HTMLAttributes } from 'vue'
import { YearCalendar as YearCalendarPrimitive } from '@hamur/ui-vue/year-calendar'
import {
  yearCalendarNavButtonClassName,
  yearCalendarNavIconClassName,
} from '../../styles/year-calendar.ts'
import { cn } from '../../styles/utils.ts'
import { buttonVariants } from '../button'

const props = withDefaults(
  defineProps<{
    class?: HTMLAttributes['class']
    variant?: VariantProps<typeof buttonVariants>['variant']
  }>(),
  { variant: 'ghost' },
)
</script>

<template>
  <YearCalendarPrimitive.PrevButton
    data-slot="year-calendar-prev-button"
    :class="
      cn(buttonVariants({ variant: props.variant }), yearCalendarNavButtonClassName, props.class)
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
        :class="yearCalendarNavIconClassName"
      >
        <path d="m15 18-6-6 6-6" />
      </svg>
    </slot>
  </YearCalendarPrimitive.PrevButton>
</template>
