<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Menu as MenuPrimitive } from '@hamur/ui-vue/menu'
import { dropdownMenuItemClassName } from '../../styles/dropdown-menu.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <MenuPrimitive.LinkItem
    data-slot="dropdown-menu-link-item"
    :class="cn(dropdownMenuItemClassName, props.class)"
  >
    <slot />
  </MenuPrimitive.LinkItem>
</template>
