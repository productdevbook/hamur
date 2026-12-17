<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { TimePicker as TimePickerPrimitive } from '@hamur/ui-vue/time-picker'
import { datePickerInputClassName } from '../../styles/date-picker.ts'
import { cn } from '../../styles/utils.ts'
import TimePickerSegment from './TimePickerSegment.vue'

type Segment = InstanceType<typeof TimePickerPrimitive.Segment>['$props']['segment']
type Slot = Parameters<
  NonNullable<InstanceType<typeof TimePickerPrimitive.Input>['$slots']['default']>
>[0] & {
  segments: Segment[]
}

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <TimePickerPrimitive.Input
    v-slot="slotProps"
    data-slot="time-picker-input"
    :class="cn(datePickerInputClassName, props.class)"
  >
    <slot :segments="(slotProps as Slot).segments">
      <TimePickerSegment
        v-for="segment in (slotProps as Slot).segments"
        :key="segment.index"
        :segment="segment"
      />
    </slot>
  </TimePickerPrimitive.Input>
</template>
