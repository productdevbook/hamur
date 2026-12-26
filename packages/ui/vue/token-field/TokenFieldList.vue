<script setup lang="ts">
import type { HTMLAttributes, Slot } from 'vue'
import { h, useSlots } from 'vue'
import { TokenField as TokenFieldPrimitive } from '@hamur/ui-vue/token-field'
import { tokenFieldListClassName } from '../../styles/token-field.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()

const slots = useSlots() as { default?: Slot; item?: Slot }

const element = () =>
  h(
    TokenFieldPrimitive.List,
    { 'data-slot': 'token-field-list', class: cn(tokenFieldListClassName, props.class) },
    { default: slots.default, item: slots.item },
  )
</script>

<template>
  <component :is="element()" />
</template>
