<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { TimePicker as TimePickerPrimitive } from '@hamur/ui-vue/time-picker'
import { datePickerControlClassName } from '../../styles/date-picker.ts'
import { cn } from '../../styles/utils.ts'
const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <TimePickerPrimitive.Control
    data-slot="time-picker-control"
    :class="cn(datePickerControlClassName, props.class)"
  >
    <slot />
  </TimePickerPrimitive.Control>
</template>
