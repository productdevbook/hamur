<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { DatePicker as DatePickerPrimitive } from '@hamur/ui-vue/date-picker'
import { datePickerCloseClassName } from '../../styles/date-picker.ts'
import { cn } from '../../styles/utils.ts'
import { buttonVariants } from '../button'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <DatePickerPrimitive.Close
    data-slot="date-picker-close"
    :class="
      cn(buttonVariants({ variant: 'outline', size: 'sm' }), datePickerCloseClassName, props.class)
    "
  >
    <slot />
  </DatePickerPrimitive.Close>
</template>
