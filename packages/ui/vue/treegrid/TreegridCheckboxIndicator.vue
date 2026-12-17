<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Treegrid as TreegridPrimitive } from '@hamur/ui-vue/treegrid'
import {
  treegridCheckboxCheckClassName,
  treegridCheckboxIndicatorClassName,
  treegridCheckboxMinusClassName,
} from '../../styles/treegrid.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <TreegridPrimitive.CheckboxIndicator
    data-slot="treegrid-checkbox-indicator"
    :class="cn(treegridCheckboxIndicatorClassName, props.class)"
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
        :class="treegridCheckboxCheckClassName"
      >
        <path d="M20 6 9 17l-5-5" />
      </svg>
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
        :class="treegridCheckboxMinusClassName"
      >
        <path d="M5 12h14" />
      </svg>
    </slot>
  </TreegridPrimitive.CheckboxIndicator>
</template>
