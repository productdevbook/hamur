<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { DatePicker as DatePickerPrimitive } from '@hamur/ui-vue/date-picker'
import { datePickerControlClassName } from '../../styles/date-picker.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <DatePickerPrimitive.Control
    data-slot="date-picker-control"
    :class="cn(datePickerControlClassName, props.class)"
  >
    <slot />
  </DatePickerPrimitive.Control>
</template>
