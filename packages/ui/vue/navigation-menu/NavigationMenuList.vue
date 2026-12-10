<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { NavigationMenu as NavigationMenuPrimitive } from '@hamur/ui-vue/navigation-menu'
import { navigationMenuListClassName } from '../../styles/navigation-menu.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <NavigationMenuPrimitive.List
    data-slot="navigation-menu-list"
    :class="cn(navigationMenuListClassName, props.class)"
  >
    <slot />
  </NavigationMenuPrimitive.List>
</template>
