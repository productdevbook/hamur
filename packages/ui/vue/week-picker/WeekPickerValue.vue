<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { h, useSlots } from 'vue'
import { WeekPicker as WeekPickerPrimitive } from '@hamur/ui-vue/week-picker'
import { weekPickerValueClassName } from '../../styles/week-picker.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()

const slots = useSlots()

const element = () =>
  h(
    WeekPickerPrimitive.Value,
    { 'data-slot': 'week-picker-value', class: cn(weekPickerValueClassName, props.class) },
    slots,
  )
</script>

<template>
  <component :is="element()" />
</template>
