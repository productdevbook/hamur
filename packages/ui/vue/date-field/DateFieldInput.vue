<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { DateField as DateFieldPrimitive } from '@hamur/ui-vue/date-field'
import { dateFieldInputClassName } from '../../styles/date-field.ts'
import { cn } from '../../styles/utils.ts'
import DateFieldSegment from './DateFieldSegment.vue'

type Segment = InstanceType<typeof DateFieldPrimitive.Segment>['$props']['segment']
type Slot = Parameters<
  NonNullable<InstanceType<typeof DateFieldPrimitive.Input>['$slots']['default']>
>[0] & {
  segments: Segment[]
}

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <DateFieldPrimitive.Input
    v-slot="slotProps"
    data-slot="date-field-input"
    :class="cn(dateFieldInputClassName, props.class)"
  >
    <slot :segments="(slotProps as Slot).segments">
      <DateFieldSegment
        v-for="segment in (slotProps as Slot).segments"
        :key="segment.index"
        :segment="segment"
      />
    </slot>
  </DateFieldPrimitive.Input>
</template>
