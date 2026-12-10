<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { MonthRangePicker as MonthRangePickerPrimitive } from '@hamur/ui-vue/month-range-picker'
import { monthPickerCloseClassName } from '../../styles/month-picker.ts'
import { cn } from '../../styles/utils.ts'
import { buttonVariants } from '../button'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <MonthRangePickerPrimitive.Close
    data-slot="month-range-picker-close"
    :class="
      cn(buttonVariants({ variant: 'outline', size: 'sm' }), monthPickerCloseClassName, props.class)
    "
  >
    <slot />
  </MonthRangePickerPrimitive.Close>
</template>
