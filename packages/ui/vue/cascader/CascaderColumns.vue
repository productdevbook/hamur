<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { h, useAttrs, useSlots } from 'vue'
import { Cascader as CascaderPrimitive } from '@hamur/ui-vue/cascader'
import { cascaderColumnsClassName } from '../../styles/cascader.ts'
import { cn } from '../../styles/utils.ts'

defineOptions({ inheritAttrs: false })

const props = defineProps<{ class?: HTMLAttributes['class'] }>()

const attrs = useAttrs()
const slots = useSlots()

// The slots go to the Base UI part as they are: the `column` slot (`<template #column="column">`)
// renders once for each column, as upstream's function child. A slot re-declared in this template
// would hand the part an object, not the column.
const element = () =>
  h(
    CascaderPrimitive.Columns,
    {
      'data-slot': 'cascader-columns',
      ...attrs,
      class: cn(cascaderColumnsClassName, props.class),
    },
    slots,
  )
</script>

<template>
  <component :is="element()" />
</template>
