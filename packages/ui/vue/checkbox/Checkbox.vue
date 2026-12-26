<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Checkbox as CheckboxPrimitive } from '@hamur/ui-vue/checkbox'
import {
  checkboxCheckClassName,
  checkboxClassName,
  checkboxDashClassName,
  checkboxIndicatorClassName,
} from '../../styles/checkbox.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <CheckboxPrimitive.Root data-slot="checkbox" :class="cn(checkboxClassName, props.class)">
    <CheckboxPrimitive.Indicator data-slot="checkbox-indicator" :class="checkboxIndicatorClassName">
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
        <path :class="checkboxCheckClassName" d="M20 6 9 17l-5-5" />
        <path :class="checkboxDashClassName" d="M5 12h14" />
      </svg>
    </CheckboxPrimitive.Indicator>
  </CheckboxPrimitive.Root>
</template>
