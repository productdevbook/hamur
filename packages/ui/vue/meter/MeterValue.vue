<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { h, useAttrs, useSlots } from 'vue'
import { Meter as MeterPrimitive } from '@hamur/ui-vue/meter'
import { meterValueClassName } from '../../styles/meter.ts'
import { cn } from '../../styles/utils.ts'

defineOptions({ inheritAttrs: false })

const props = defineProps<{ class?: HTMLAttributes['class'] }>()

const attrs = useAttrs()
const slots = useSlots()

// The slots go to the Base UI part as they are: it calls the default slot with the formatted
// value and the value, and shows the formatted value only when there is none.
const element = () =>
  h(
    MeterPrimitive.Value,
    { 'data-slot': 'meter-value', ...attrs, class: cn(meterValueClassName, props.class) },
    slots,
  )
</script>

<template>
  <component :is="element()" />
</template>
