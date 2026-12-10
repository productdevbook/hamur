<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { TimeField as TimeFieldPrimitive } from '@hamur/ui-vue/time-field'
import { timeFieldInputClassName } from '../../styles/time-field.ts'
import { cn } from '../../styles/utils.ts'
import TimeFieldSegment from './TimeFieldSegment.vue'

type Segment = InstanceType<typeof TimeFieldPrimitive.Segment>['$props']['segment']
type Slot = Parameters<
  NonNullable<InstanceType<typeof TimeFieldPrimitive.Input>['$slots']['default']>
>[0] & {
  segments: Segment[]
}

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <TimeFieldPrimitive.Input
    v-slot="slotProps"
    data-slot="time-field-input"
    :class="cn(timeFieldInputClassName, props.class)"
  >
    <slot :segments="(slotProps as Slot).segments">
      <TimeFieldSegment
        v-for="segment in (slotProps as Slot).segments"
        :key="segment.index"
        :segment="segment"
      />
    </slot>
  </TimeFieldPrimitive.Input>
</template>
