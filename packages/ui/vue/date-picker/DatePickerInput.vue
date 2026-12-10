<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { DatePicker as DatePickerPrimitive } from '@hamur/ui-vue/date-picker'
import { datePickerInputClassName } from '../../styles/date-picker.ts'
import { cn } from '../../styles/utils.ts'
import DatePickerSegment from './DatePickerSegment.vue'

type Segment = InstanceType<typeof DatePickerPrimitive.Segment>['$props']['segment']
type Slot = Parameters<
  NonNullable<InstanceType<typeof DatePickerPrimitive.Input>['$slots']['default']>
>[0] & {
  segments: Segment[]
}

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <DatePickerPrimitive.Input
    v-slot="slotProps"
    data-slot="date-picker-input"
    :class="cn(datePickerInputClassName, props.class)"
  >
    <slot :segments="(slotProps as Slot).segments">
      <DatePickerSegment
        v-for="segment in (slotProps as Slot).segments"
        :key="segment.index"
        :segment="segment"
      />
    </slot>
  </DatePickerPrimitive.Input>
</template>
