<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { WeekPicker as WeekPickerPrimitive } from '@hamur/ui-vue/week-picker'
import { weekPickerTriggerClassName } from '../../styles/week-picker.ts'
import { cn } from '../../styles/utils.ts'
import { buttonVariants } from '../button'
import WeekPickerValue from './WeekPickerValue.vue'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <WeekPickerPrimitive.Trigger
    data-slot="week-picker-trigger"
    :class="cn(buttonVariants({ variant: 'outline' }), weekPickerTriggerClassName, props.class)"
  >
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
      <path d="M8 14h.01" />
      <path d="M12 14h.01" />
      <path d="M16 14h.01" />
      <path d="M8 18h.01" />
      <path d="M12 18h.01" />
      <path d="M16 18h.01" />
    </svg>
    <slot>
      <WeekPickerValue />
    </slot>
  </WeekPickerPrimitive.Trigger>
</template>
