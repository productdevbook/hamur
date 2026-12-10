<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { MonthPicker as MonthPickerPrimitive } from '@hamur/ui-vue/month-picker'
import { monthPickerInputClassName } from '../../styles/month-picker.ts'
import { cn } from '../../styles/utils.ts'
import MonthPickerSegment from './MonthPickerSegment.vue'

type Segment = InstanceType<typeof MonthPickerPrimitive.Segment>['$props']['segment']
type Slot = Parameters<
  NonNullable<InstanceType<typeof MonthPickerPrimitive.Input>['$slots']['default']>
>[0] & {
  segments: Segment[]
}

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <MonthPickerPrimitive.Input
    v-slot="slotProps"
    data-slot="month-picker-input"
    :class="cn(monthPickerInputClassName, props.class)"
  >
    <slot :segments="(slotProps as Slot).segments">
      <MonthPickerSegment
        v-for="segment in (slotProps as Slot).segments"
        :key="segment.index"
        :segment="segment"
      />
    </slot>
  </MonthPickerPrimitive.Input>
</template>
