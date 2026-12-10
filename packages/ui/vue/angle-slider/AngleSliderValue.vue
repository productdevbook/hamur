<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { h, useAttrs, useSlots } from 'vue'
import { AngleSlider as AngleSliderPrimitive } from '@hamur/ui-vue/angle-slider'
import { angleSliderValueClassName } from '../../styles/angle-slider.ts'
import { cn } from '../../styles/utils.ts'

defineOptions({ inheritAttrs: false })

const props = defineProps<{ class?: HTMLAttributes['class'] }>()

const attrs = useAttrs()
const slots = useSlots()

// The slots go to the Base UI part as they are: it calls the default slot with the formatted
// value and the value, and shows the formatted value only when there is none.
const element = () =>
  h(
    AngleSliderPrimitive.Value,
    {
      'data-slot': 'angle-slider-value',
      ...attrs,
      class: cn(angleSliderValueClassName, props.class),
    },
    slots,
  )
</script>

<template>
  <component :is="element()" />
</template>
