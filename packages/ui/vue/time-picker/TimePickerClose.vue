<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { TimePicker as TimePickerPrimitive } from '@hamur/ui-vue/time-picker'
import { timePickerCloseClassName } from '../../styles/time-picker.ts'
import { cn } from '../../styles/utils.ts'
import { buttonVariants } from '../button'
const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <TimePickerPrimitive.Close
    data-slot="time-picker-close"
    :class="
      cn(buttonVariants({ variant: 'outline', size: 'sm' }), timePickerCloseClassName, props.class)
    "
  >
    <slot />
  </TimePickerPrimitive.Close>
</template>
