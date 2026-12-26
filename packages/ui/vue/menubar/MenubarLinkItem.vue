<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Menu as MenuPrimitive } from '@hamur/ui-vue/menu'
import { menubarItemClassName } from '../../styles/menubar.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <MenuPrimitive.LinkItem
    data-slot="menubar-link-item"
    :class="cn(menubarItemClassName, props.class)"
  >
    <slot />
  </MenuPrimitive.LinkItem>
</template>
