<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { NumberField as NumberFieldPrimitive } from '@hamur/ui-vue/number-field'
import {
  numberFieldButtonClassName,
  numberFieldDecrementClassName,
} from '../../styles/number-field.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <NumberFieldPrimitive.Decrement
    data-slot="number-field-decrement"
    :class="cn(numberFieldButtonClassName, numberFieldDecrementClassName, props.class)"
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
      </svg>
    </slot>
  </NumberFieldPrimitive.Decrement>
</template>
