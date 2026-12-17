<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { TimePicker as TimePickerPrimitive } from '@hamur/ui-vue/time-picker'
import { timePickerColumnsClassName } from '../../styles/time-picker.ts'
import { cn } from '../../styles/utils.ts'
const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <TimePickerPrimitive.Columns
    data-slot="time-picker-columns"
    :class="cn(timePickerColumnsClassName, props.class)"
  >
    <slot />
  </TimePickerPrimitive.Columns>
</template>
