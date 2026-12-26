<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Menu as MenuPrimitive } from '@hamur/ui-vue/menu'
import { dropdownMenuClearClassName } from '../../styles/dropdown-menu.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <MenuPrimitive.Clear
    data-slot="dropdown-menu-clear"
    :class="cn(dropdownMenuClearClassName, props.class)"
  >
    <slot />
  </MenuPrimitive.Clear>
</template>
