<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { h } from 'vue'
import { Combobox as ComboboxPrimitive } from '@hamur/ui-vue/combobox'
import {
  comboboxIconClassName,
  comboboxItemClassName,
  comboboxItemIndicatorClassName,
} from '../../styles/combobox.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()

const indicator = h('span', { class: comboboxItemIndicatorClassName })
</script>

<template>
  <ComboboxPrimitive.Item data-slot="combobox-item" :class="cn(comboboxItemClassName, props.class)">
    <slot />
    <ComboboxPrimitive.ItemIndicator :render="indicator">
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
        :class="comboboxIconClassName"
      >
        <path d="M20 6 9 17l-5-5" />
      </svg>
    </ComboboxPrimitive.ItemIndicator>
  </ComboboxPrimitive.Item>
</template>
