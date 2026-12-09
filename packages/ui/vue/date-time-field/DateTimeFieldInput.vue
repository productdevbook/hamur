<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { DateTimeField as DateTimeFieldPrimitive } from '@hamur/ui-vue/date-time-field'
import { dateTimeFieldInputClassName } from '../../styles/date-time-field.ts'
import { cn } from '../../styles/utils.ts'
import DateTimeFieldSegment from './DateTimeFieldSegment.vue'

type Segment = InstanceType<typeof DateTimeFieldPrimitive.Segment>['$props']['segment']
type Slot = Parameters<
  NonNullable<InstanceType<typeof DateTimeFieldPrimitive.Input>['$slots']['default']>
>[0] & {
  segments: Segment[]
}

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <DateTimeFieldPrimitive.Input
    v-slot="slotProps"
    data-slot="date-time-field-input"
    :class="cn(dateTimeFieldInputClassName, props.class)"
  >
    <slot :segments="(slotProps as Slot).segments">
      <DateTimeFieldSegment
        v-for="segment in (slotProps as Slot).segments"
        :key="segment.index"
        :segment="segment"
      />
    </slot>
  </DateTimeFieldPrimitive.Input>
</template>
