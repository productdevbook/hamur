<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Menu as MenuPrimitive } from '@hamur/ui-vue/menu'
import {
  dropdownMenuSubTriggerClassName,
  dropdownMenuSubTriggerIconClassName,
} from '../../styles/dropdown-menu.ts'
import { cn } from '../../styles/utils.ts'

const props = withDefaults(defineProps<{ class?: HTMLAttributes['class']; inset?: boolean }>(), {
  inset: undefined,
})
</script>

<template>
  <MenuPrimitive.SubmenuTrigger
    data-slot="dropdown-menu-sub-trigger"
    :data-inset="inset"
    :class="cn(dropdownMenuSubTriggerClassName, props.class)"
  >
    <slot />
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
      :class="dropdownMenuSubTriggerIconClassName"
    >
      <path d="m9 18 6-6-6-6" />
    </svg>
  </MenuPrimitive.SubmenuTrigger>
</template>
