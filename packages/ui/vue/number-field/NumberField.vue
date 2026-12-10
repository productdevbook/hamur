<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { NumberField as NumberFieldPrimitive } from '@hamur/ui-vue/number-field'
import { numberFieldClassName } from '../../styles/number-field.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <NumberFieldPrimitive.Root
    data-slot="number-field"
    :class="cn(numberFieldClassName, props.class)"
  >
    <slot />
  </NumberFieldPrimitive.Root>
</template>
