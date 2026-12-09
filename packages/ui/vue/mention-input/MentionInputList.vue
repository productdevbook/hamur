<script setup lang="ts">
import type { HTMLAttributes, Slot } from 'vue'
import { h, useSlots } from 'vue'
import { MentionInput as MentionInputPrimitive } from '@hamur/ui-vue/mention-input'
import { mentionInputListClassName } from '../../styles/mention-input.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()

// The slots go to the Base UI part as they are: the default slot renders once, as children, and
// the `item` slot (`<template #item="item">`) once for each filtered item, as upstream's function
// child. A slot re-declared in this template would hand the part an object, not the item.
const slots = useSlots() as { default?: Slot; item?: Slot }

const element = () =>
  h(
    MentionInputPrimitive.List,
    { 'data-slot': 'mention-input-list', class: cn(mentionInputListClassName, props.class) },
    { default: slots.default, item: slots.item },
  )
</script>

<template>
  <component :is="element()" />
</template>
