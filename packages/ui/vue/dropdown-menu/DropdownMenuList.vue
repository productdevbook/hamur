<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Menu as MenuPrimitive } from '@hamur/ui-vue/menu'
import { dropdownMenuListClassName } from '../../styles/dropdown-menu.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <MenuPrimitive.List
    data-slot="dropdown-menu-list"
    :class="cn(dropdownMenuListClassName, props.class)"
  >
    <slot />
  </MenuPrimitive.List>
</template>
