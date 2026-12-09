<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Select as SelectPrimitive } from '@hamur/ui-vue/select'
import { selectScrollDownButtonClassName } from '../../styles/select.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <SelectPrimitive.ScrollDownArrow
    data-slot="select-scroll-down-button"
    :class="cn(selectScrollDownButtonClassName, props.class)"
  >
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
      <path d="m6 9 6 6 6-6" />
    </svg>
  </SelectPrimitive.ScrollDownArrow>
</template>
