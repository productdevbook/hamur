<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { h, useAttrs, useSlots } from 'vue'
import { TreeSelect as TreeSelectPrimitive } from '@hamur/ui-vue/tree-select'
import { treeSelectValueClassName } from '../../styles/tree-select.ts'
import { cn } from '../../styles/utils.ts'

defineOptions({ inheritAttrs: false })

const props = defineProps<{ class?: HTMLAttributes['class'] }>()

const attrs = useAttrs()
const slots = useSlots()

// The slots go to the Base UI part as they are: it calls the default slot with the value, and
// shows the placeholder or the item's text only when there is none.
const element = () =>
  h(
    TreeSelectPrimitive.Value,
    {
      'data-slot': 'tree-select-value',
      ...attrs,
      class: cn(treeSelectValueClassName, props.class),
    },
    slots,
  )
</script>

<template>
  <component :is="element()" />
</template>
