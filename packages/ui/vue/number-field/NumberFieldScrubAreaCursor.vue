<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { NumberField as NumberFieldPrimitive } from '@hamur/ui-vue/number-field'
import { numberFieldScrubAreaCursorClassName } from '../../styles/number-field.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <NumberFieldPrimitive.ScrubAreaCursor
    data-slot="number-field-scrub-area-cursor"
    :class="cn(numberFieldScrubAreaCursorClassName, props.class)"
  >
    <slot />
  </NumberFieldPrimitive.ScrubAreaCursor>
</template>
