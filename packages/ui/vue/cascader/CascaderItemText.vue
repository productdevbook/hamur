<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { h, useAttrs, useSlots } from 'vue'
import { Cascader as CascaderPrimitive } from '@hamur/ui-vue/cascader'
import { cascaderItemTextClassName } from '../../styles/cascader.ts'
import { cn } from '../../styles/utils.ts'

defineOptions({ inheritAttrs: false })

const props = defineProps<{ class?: HTMLAttributes['class'] }>()

const attrs = useAttrs()
const slots = useSlots()

// The slots go to the Base UI part as they are: without a default slot it writes the item's label,
// or its path in the results.
const element = () =>
  h(
    CascaderPrimitive.ItemText,
    {
      'data-slot': 'cascader-item-text',
      ...attrs,
      class: cn(cascaderItemTextClassName, props.class),
    },
    slots,
  )
</script>

<template>
  <component :is="element()" />
</template>
