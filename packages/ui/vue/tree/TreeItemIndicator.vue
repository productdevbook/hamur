<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Tree as TreePrimitive } from '@hamur/ui-vue/tree'
import {
  treeItemIndicatorClassName,
  treeItemIndicatorCheckClassName,
  treeItemIndicatorMixedClassName,
} from '../../styles/tree.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <TreePrimitive.ItemIndicator
    data-slot="tree-item-indicator"
    :class="cn(treeItemIndicatorClassName, props.class)"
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
        :class="treeItemIndicatorCheckClassName"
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
        :class="treeItemIndicatorMixedClassName"
      >
        <path d="M5 12h14" />
      </svg>
    </slot>
  </TreePrimitive.ItemIndicator>
</template>
