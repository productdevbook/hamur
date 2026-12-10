<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { TreeSelect as TreeSelectPrimitive } from '@hamur/ui-vue/tree-select'
import {
  treeSelectItemIndicatorClassName,
  treeSelectItemIndicatorCheckClassName,
  treeSelectItemIndicatorMixedClassName,
} from '../../styles/tree-select.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <TreeSelectPrimitive.ItemIndicator
    data-slot="tree-select-item-indicator"
    :class="cn(treeSelectItemIndicatorClassName, props.class)"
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
        :class="treeSelectItemIndicatorCheckClassName"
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
        :class="treeSelectItemIndicatorMixedClassName"
      >
        <path d="M5 12h14" />
      </svg>
    </slot>
  </TreeSelectPrimitive.ItemIndicator>
</template>
