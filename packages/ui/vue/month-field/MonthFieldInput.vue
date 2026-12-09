<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { MonthField as MonthFieldPrimitive } from '@hamur/ui-vue/month-field'
import { monthFieldInputClassName } from '../../styles/month-field.ts'
import { cn } from '../../styles/utils.ts'
import MonthFieldSegment from './MonthFieldSegment.vue'

type Segment = InstanceType<typeof MonthFieldPrimitive.Segment>['$props']['segment']
type Slot = Parameters<
  NonNullable<InstanceType<typeof MonthFieldPrimitive.Input>['$slots']['default']>
>[0] & {
  segments: Segment[]
}

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <MonthFieldPrimitive.Input
    v-slot="slotProps"
    data-slot="month-field-input"
    :class="cn(monthFieldInputClassName, props.class)"
  >
    <slot :segments="(slotProps as Slot).segments">
      <MonthFieldSegment
        v-for="segment in (slotProps as Slot).segments"
        :key="segment.index"
        :segment="segment"
      />
    </slot>
  </MonthFieldPrimitive.Input>
</template>
