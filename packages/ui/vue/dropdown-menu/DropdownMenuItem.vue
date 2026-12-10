<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Menu as MenuPrimitive } from '@hamur/ui-vue/menu'
import { dropdownMenuItemClassName } from '../../styles/dropdown-menu.ts'
import { cn } from '../../styles/utils.ts'

const props = withDefaults(
  defineProps<{
    class?: HTMLAttributes['class']
    inset?: boolean
    variant?: 'default' | 'destructive'
  }>(),
  // `undefined`, not Vue's `false` for an absent boolean, so `data-inset` is left out unless set.
  { inset: undefined, variant: 'default' },
)
</script>

<template>
  <MenuPrimitive.Item
    data-slot="dropdown-menu-item"
    :data-inset="inset"
    :data-variant="variant"
    :class="cn(dropdownMenuItemClassName, props.class)"
  >
    <slot />
  </MenuPrimitive.Item>
</template>
