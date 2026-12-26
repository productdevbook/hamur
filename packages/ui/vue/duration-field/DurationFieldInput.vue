<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { DurationField as DurationFieldPrimitive } from '@hamur/ui-vue/duration-field'
import { durationFieldInputClassName } from '../../styles/duration-field.ts'
import { cn } from '../../styles/utils.ts'
import DurationFieldSegment from './DurationFieldSegment.vue'

type Segment = InstanceType<typeof DurationFieldPrimitive.Segment>['$props']['segment']
type Slot = Parameters<
  NonNullable<InstanceType<typeof DurationFieldPrimitive.Input>['$slots']['default']>
>[0] & {
  segments: Segment[]
}

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <DurationFieldPrimitive.Input
    v-slot="slotProps"
    data-slot="duration-field-input"
    :class="cn(durationFieldInputClassName, props.class)"
  >
    <slot :segments="(slotProps as Slot).segments">
      <DurationFieldSegment
        v-for="segment in (slotProps as Slot).segments"
        :key="segment.index"
        :segment="segment"
      />
    </slot>
  </DurationFieldPrimitive.Input>
</template>
