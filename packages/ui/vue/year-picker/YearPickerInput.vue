<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { YearPicker as YearPickerPrimitive } from '@hamur/ui-vue/year-picker'
import { yearPickerInputClassName } from '../../styles/year-picker.ts'
import { cn } from '../../styles/utils.ts'
import YearPickerSegment from './YearPickerSegment.vue'

type Segment = InstanceType<typeof YearPickerPrimitive.Segment>['$props']['segment']
type Slot = Parameters<
  NonNullable<InstanceType<typeof YearPickerPrimitive.Input>['$slots']['default']>
>[0] & {
  segments: Segment[]
}

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <YearPickerPrimitive.Input
    v-slot="slotProps"
    data-slot="year-picker-input"
    :class="cn(yearPickerInputClassName, props.class)"
  >
    <slot :segments="(slotProps as Slot).segments">
      <YearPickerSegment
        v-for="segment in (slotProps as Slot).segments"
        :key="segment.index"
        :segment="segment"
      />
    </slot>
  </YearPickerPrimitive.Input>
</template>
