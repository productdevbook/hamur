<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { h, useAttrs, useSlots } from 'vue'
import { Editable as EditablePrimitive } from '@hamur/ui-vue/editable'
import { editablePreviewClassName } from '../../styles/editable.ts'
import { cn } from '../../styles/utils.ts'

defineOptions({ inheritAttrs: false })

const props = defineProps<{ class?: HTMLAttributes['class'] }>()

const attrs = useAttrs()
const slots = useSlots()

// The slots go to the Base UI part as they are: without a default slot it writes the value, or
// the placeholder while the value is empty.
const element = () =>
  h(
    EditablePrimitive.Preview,
    {
      'data-slot': 'editable-preview',
      ...attrs,
      class: cn(editablePreviewClassName, props.class),
    },
    slots,
  )
</script>

<template>
  <component :is="element()" />
</template>
