<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { YearRangePicker as YearRangePickerPrimitive } from '@hamur/ui-vue/year-range-picker'
import { yearPickerCloseClassName } from '../../styles/year-picker.ts'
import { cn } from '../../styles/utils.ts'
import { buttonVariants } from '../button'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <YearRangePickerPrimitive.Close
    data-slot="year-range-picker-close"
    :class="
      cn(buttonVariants({ variant: 'outline', size: 'sm' }), yearPickerCloseClassName, props.class)
    "
  >
    <slot />
  </YearRangePickerPrimitive.Close>
</template>
