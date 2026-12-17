<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { TimePicker as TimePickerPrimitive } from '@hamur/ui-vue/time-picker'
import { timePickerListClassName } from '../../styles/time-picker.ts'
import { cn } from '../../styles/utils.ts'
import TimePickerOption from './TimePickerOption.vue'
const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <TimePickerPrimitive.List
    v-slot="slotProps"
    data-slot="time-picker-list"
    :class="cn(timePickerListClassName, props.class)"
  >
    <slot v-bind="slotProps">
      <TimePickerOption v-for="option in slotProps.options" :key="option.key" :option="option" />
    </slot>
  </TimePickerPrimitive.List>
</template>
