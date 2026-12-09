<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { h } from 'vue'
import { Select as SelectPrimitive } from '@hamur/ui-vue/select'
import {
  selectIconClassName,
  selectItemClassName,
  selectItemIndicatorClassName,
  selectItemTextClassName,
} from '../../styles/select.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()

const indicator = h('span', { class: selectItemIndicatorClassName })
</script>

<template>
  <SelectPrimitive.Item data-slot="select-item" :class="cn(selectItemClassName, props.class)">
    <SelectPrimitive.ItemText :class="selectItemTextClassName">
      <slot />
    </SelectPrimitive.ItemText>
    <SelectPrimitive.ItemIndicator :render="indicator">
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
        :class="selectIconClassName"
      >
        <path d="M20 6 9 17l-5-5" />
      </svg>
    </SelectPrimitive.ItemIndicator>
  </SelectPrimitive.Item>
</template>
