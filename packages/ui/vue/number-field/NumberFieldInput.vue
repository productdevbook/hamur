<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { NumberField as NumberFieldPrimitive } from '@hamur/ui-vue/number-field'
import { numberFieldInputClassName } from '../../styles/number-field.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <NumberFieldPrimitive.Input
    data-slot="number-field-input"
    :class="cn(numberFieldInputClassName, props.class)"
  />
</template>
