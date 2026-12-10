<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { NavigationMenu as NavigationMenuPrimitive } from '@hamur/ui-vue/navigation-menu'
import { navigationMenuItemClassName } from '../../styles/navigation-menu.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <NavigationMenuPrimitive.Item
    data-slot="navigation-menu-item"
    :class="cn(navigationMenuItemClassName, props.class)"
  >
    <slot />
  </NavigationMenuPrimitive.Item>
</template>
