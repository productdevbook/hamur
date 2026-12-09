<script setup lang="ts">
import type { VariantProps } from 'class-variance-authority'
import type { HTMLAttributes } from 'vue'
import { MonthCalendar as MonthCalendarPrimitive } from '@hamur/ui-vue/month-calendar'
import {
  monthCalendarNavButtonClassName,
  monthCalendarNavIconClassName,
} from '../../styles/month-calendar.ts'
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
  <MonthCalendarPrimitive.PrevButton
    data-slot="month-calendar-prev-button"
    :class="
      cn(buttonVariants({ variant: props.variant }), monthCalendarNavButtonClassName, props.class)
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
        :class="monthCalendarNavIconClassName"
      >
        <path d="m15 18-6-6 6-6" />
      </svg>
    </slot>
  </MonthCalendarPrimitive.PrevButton>
</template>
