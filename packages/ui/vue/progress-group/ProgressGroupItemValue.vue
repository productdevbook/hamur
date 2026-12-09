<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { h, useAttrs, useSlots } from 'vue'
import { ProgressGroup as ProgressGroupPrimitive } from '@hamur/ui-vue/progress-group'
import { progressGroupItemValueClassName } from '../../styles/progress-group.ts'
import { cn } from '../../styles/utils.ts'

defineOptions({ inheritAttrs: false })

const props = defineProps<{ class?: HTMLAttributes['class'] }>()

const attrs = useAttrs()
const slots = useSlots()

// The slots go to the Base UI part as they are: it calls the default slot with the formatted
// value and the value, and shows the formatted value only when there is none.
const element = () =>
  h(
    ProgressGroupPrimitive.ItemValue,
    {
      'data-slot': 'progress-group-item-value',
      ...attrs,
      class: cn(progressGroupItemValueClassName, props.class),
    },
    slots,
  )
</script>

<template>
  <component :is="element()" />
</template>
