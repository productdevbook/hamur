<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { h, useAttrs, useSlots } from 'vue'
import { Cascader as CascaderPrimitive } from '@hamur/ui-vue/cascader'
import { cascaderValueClassName } from '../../styles/cascader.ts'
import { cn } from '../../styles/utils.ts'

defineOptions({ inheritAttrs: false })

const props = defineProps<{ class?: HTMLAttributes['class'] }>()

const attrs = useAttrs()
const slots = useSlots()

// The slots go to the Base UI part as they are: it calls the default slot with the value and the
// paths, and shows the placeholder or the path text only when there is none.
const element = () =>
  h(
    CascaderPrimitive.Value,
    {
      'data-slot': 'cascader-value',
      ...attrs,
      class: cn(cascaderValueClassName, props.class),
    },
    slots,
  )
</script>

<template>
  <component :is="element()" />
</template>
