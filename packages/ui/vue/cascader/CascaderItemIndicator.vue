<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Cascader as CascaderPrimitive } from '@hamur/ui-vue/cascader'
import {
  cascaderItemIndicatorClassName,
  cascaderItemIndicatorCheckClassName,
  cascaderItemIndicatorMixedClassName,
} from '../../styles/cascader.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <CascaderPrimitive.ItemIndicator
    data-slot="cascader-item-indicator"
    :class="cn(cascaderItemIndicatorClassName, props.class)"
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
        :class="cascaderItemIndicatorCheckClassName"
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
        :class="cascaderItemIndicatorMixedClassName"
      >
        <path d="M5 12h14" />
      </svg>
    </slot>
  </CascaderPrimitive.ItemIndicator>
</template>
