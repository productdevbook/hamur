<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { h, useAttrs, useSlots } from 'vue'
import { Cascader as CascaderPrimitive, type CascaderColumnData } from '@hamur/ui-vue/cascader'
import { cascaderColumnClassName } from '../../styles/cascader.ts'
import { cn } from '../../styles/utils.ts'

defineOptions({ inheritAttrs: false })

const props = defineProps<{ class?: HTMLAttributes['class']; column: CascaderColumnData }>()

const attrs = useAttrs()
const slots = useSlots()

// The slots go to the Base UI part as they are: the `item` slot (`<template #item="item">`)
// renders once for each item of the column, as upstream's function child.
const element = () =>
  h(
    CascaderPrimitive.Column,
    {
      'data-slot': 'cascader-column',
      ...attrs,
      column: props.column,
      class: cn(cascaderColumnClassName, props.class),
    },
    slots,
  )
</script>

<template>
  <component :is="element()" />
</template>
