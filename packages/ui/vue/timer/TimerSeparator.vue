<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { h, useAttrs, useSlots } from 'vue'
import { Timer as TimerPrimitive } from '@hamur/ui-vue/timer'
import { timerSeparatorClassName } from '../../styles/timer.ts'
import { cn } from '../../styles/utils.ts'

defineOptions({ inheritAttrs: false })

const props = defineProps<{ class?: HTMLAttributes['class'] }>()

const attrs = useAttrs()
const slots = useSlots()

const element = () =>
  h(
    TimerPrimitive.Separator,
    { 'data-slot': 'timer-separator', ...attrs, class: cn(timerSeparatorClassName, props.class) },
    slots,
  )
</script>

<template>
  <component :is="element()" />
</template>
