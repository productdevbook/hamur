<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Menu as MenuPrimitive } from '@hamur/ui-vue/menu'
import { dropdownMenuLabelClassName } from '../../styles/dropdown-menu.ts'
import { cn } from '../../styles/utils.ts'

const props = withDefaults(defineProps<{ class?: HTMLAttributes['class']; inset?: boolean }>(), {
  // `undefined`, not Vue's `false` for an absent boolean, so `data-inset` is left out unless set.
  inset: undefined,
})
</script>

<template>
  <MenuPrimitive.GroupLabel
    data-slot="dropdown-menu-label"
    :data-inset="inset"
    :class="cn(dropdownMenuLabelClassName, props.class)"
  >
    <slot />
  </MenuPrimitive.GroupLabel>
</template>
