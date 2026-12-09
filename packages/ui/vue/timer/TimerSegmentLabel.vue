<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { h, useAttrs, useSlots } from 'vue'
import { Timer as TimerPrimitive } from '@hamur/ui-vue/timer'
import type { TimerSegmentState } from '@hamur/ui-vue/timer'
import { timerSegmentLabelClassName } from '../../styles/timer.ts'
import { cn } from '../../styles/utils.ts'

defineOptions({ inheritAttrs: false })

const props = defineProps<{
  class?: HTMLAttributes['class']
  unit: TimerSegmentState['unit']
}>()

const attrs = useAttrs()
const slots = useSlots()

const element = () =>
  h(
    TimerPrimitive.SegmentLabel,
    {
      'data-slot': 'timer-segment-label',
      ...attrs,
      unit: props.unit,
      class: cn(timerSegmentLabelClassName, props.class),
    },
    slots,
  )
</script>

<template>
  <component :is="element()" />
</template>
