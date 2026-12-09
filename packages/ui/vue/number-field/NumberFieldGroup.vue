<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { NumberField as NumberFieldPrimitive } from '@hamur/ui-vue/number-field'
import { numberFieldGroupClassName } from '../../styles/number-field.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <NumberFieldPrimitive.Group
    data-slot="number-field-group"
    :class="cn(numberFieldGroupClassName, props.class)"
  >
    <slot />
  </NumberFieldPrimitive.Group>
</template>
