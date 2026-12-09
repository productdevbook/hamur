<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { NumberField as NumberFieldPrimitive } from '@hamur/ui-vue/number-field'
import { numberFieldScrubAreaClassName } from '../../styles/number-field.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <NumberFieldPrimitive.ScrubArea
    data-slot="number-field-scrub-area"
    :class="cn(numberFieldScrubAreaClassName, props.class)"
  >
    <slot />
  </NumberFieldPrimitive.ScrubArea>
</template>
