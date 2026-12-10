<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { YearField as YearFieldPrimitive } from '@hamur/ui-vue/year-field'
import { yearFieldInputClassName } from '../../styles/year-field.ts'
import { cn } from '../../styles/utils.ts'
import YearFieldSegment from './YearFieldSegment.vue'

type Segment = InstanceType<typeof YearFieldPrimitive.Segment>['$props']['segment']
type Slot = Parameters<
  NonNullable<InstanceType<typeof YearFieldPrimitive.Input>['$slots']['default']>
>[0] & {
  segments: Segment[]
}

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <YearFieldPrimitive.Input
    v-slot="slotProps"
    data-slot="year-field-input"
    :class="cn(yearFieldInputClassName, props.class)"
  >
    <slot :segments="(slotProps as Slot).segments">
      <YearFieldSegment
        v-for="segment in (slotProps as Slot).segments"
        :key="segment.index"
        :segment="segment"
      />
    </slot>
  </YearFieldPrimitive.Input>
</template>
