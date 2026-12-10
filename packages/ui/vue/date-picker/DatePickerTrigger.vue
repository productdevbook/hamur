<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { DatePicker as DatePickerPrimitive } from '@hamur/ui-vue/date-picker'
import { datePickerTriggerClassName } from '../../styles/date-picker.ts'
import { cn } from '../../styles/utils.ts'
import { buttonVariants } from '../button'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <DatePickerPrimitive.Trigger
    data-slot="date-picker-trigger"
    :class="
      cn(
        buttonVariants({ variant: 'ghost', size: 'icon-sm' }),
        datePickerTriggerClassName,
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
        <path d="M8 2v4" />
        <path d="M16 2v4" />
        <rect width="18" height="18" x="3" y="4" rx="2" />
        <path d="M3 10h18" />
      </svg>
    </slot>
  </DatePickerPrimitive.Trigger>
</template>
