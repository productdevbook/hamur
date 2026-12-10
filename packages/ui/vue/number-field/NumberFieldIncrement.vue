<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { NumberField as NumberFieldPrimitive } from '@hamur/ui-vue/number-field'
import {
  numberFieldButtonClassName,
  numberFieldIncrementClassName,
} from '../../styles/number-field.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <NumberFieldPrimitive.Increment
    data-slot="number-field-increment"
    :class="cn(numberFieldButtonClassName, numberFieldIncrementClassName, props.class)"
  >
    <slot>
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
      >
        <path d="M5 12h14" />
        <path d="M12 5v14" />
      </svg>
    </slot>
  </NumberFieldPrimitive.Increment>
</template>
