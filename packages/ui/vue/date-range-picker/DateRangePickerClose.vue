<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { DateRangePicker as DateRangePickerPrimitive } from '@hamur/ui-vue/date-range-picker'
import { datePickerCloseClassName } from '../../styles/date-picker.ts'
import { cn } from '../../styles/utils.ts'
import { buttonVariants } from '../button'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <DateRangePickerPrimitive.Close
    data-slot="date-range-picker-close"
    :class="
      cn(buttonVariants({ variant: 'outline', size: 'sm' }), datePickerCloseClassName, props.class)
    "
  >
    <slot />
  </DateRangePickerPrimitive.Close>
</template>
