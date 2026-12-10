<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Menu as MenuPrimitive } from '@hamur/ui-vue/menu'
import {
  dropdownMenuRadioItemClassName,
  dropdownMenuItemIndicatorClassName,
} from '../../styles/dropdown-menu.ts'
import { cn } from '../../styles/utils.ts'

const props = withDefaults(defineProps<{ class?: HTMLAttributes['class']; inset?: boolean }>(), {
  inset: undefined,
})
</script>

<template>
  <MenuPrimitive.RadioItem
    data-slot="dropdown-menu-radio-item"
    :data-inset="inset"
    :class="cn(dropdownMenuRadioItemClassName, props.class)"
  >
    <span
      :class="dropdownMenuItemIndicatorClassName"
      data-slot="dropdown-menu-radio-item-indicator"
    >
      <MenuPrimitive.RadioItemIndicator>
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
          <path d="M20 6 9 17l-5-5" />
        </svg>
      </MenuPrimitive.RadioItemIndicator>
    </span>
    <slot />
  </MenuPrimitive.RadioItem>
</template>
