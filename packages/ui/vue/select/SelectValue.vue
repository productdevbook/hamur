<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { h, useAttrs, useSlots } from 'vue'
import { Select as SelectPrimitive } from '@hamur/ui-vue/select'
import { selectValueClassName } from '../../styles/select.ts'
import { cn } from '../../styles/utils.ts'

defineOptions({ inheritAttrs: false })

const props = defineProps<{ class?: HTMLAttributes['class'] }>()

const attrs = useAttrs()
const slots = useSlots()

// The slots go to the Base UI part as they are: it calls the default slot with the value, and
// shows the placeholder or the item's label only when there is none.
const element = () =>
  h(
    SelectPrimitive.Value,
    { 'data-slot': 'select-value', ...attrs, class: cn(selectValueClassName, props.class) },
    slots,
  )
</script>

<template>
  <component :is="element()" />
</template>
