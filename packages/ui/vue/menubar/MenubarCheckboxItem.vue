<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Menu as MenuPrimitive } from '@hamur/ui-vue/menu'
import {
  menubarCheckboxItemClassName,
  menubarItemIndicatorClassName,
} from '../../styles/menubar.ts'
import { cn } from '../../styles/utils.ts'

const props = withDefaults(defineProps<{ class?: HTMLAttributes['class']; inset?: boolean }>(), {
  // `undefined`, not Vue's `false` for an absent boolean, so `data-inset` is left out unless set.
  inset: undefined,
})
</script>

<template>
  <MenuPrimitive.CheckboxItem
    data-slot="menubar-checkbox-item"
    :data-inset="inset"
    :class="cn(menubarCheckboxItemClassName, props.class)"
  >
    <span :class="menubarItemIndicatorClassName">
      <MenuPrimitive.CheckboxItemIndicator>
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
      </MenuPrimitive.CheckboxItemIndicator>
    </span>
    <slot />
  </MenuPrimitive.CheckboxItem>
</template>
