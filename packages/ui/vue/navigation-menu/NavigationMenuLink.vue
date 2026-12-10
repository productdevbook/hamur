<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { NavigationMenu as NavigationMenuPrimitive } from '@hamur/ui-vue/navigation-menu'
import { navigationMenuLinkClassName } from '../../styles/navigation-menu.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <NavigationMenuPrimitive.Link
    data-slot="navigation-menu-link"
    :class="cn(navigationMenuLinkClassName, props.class)"
  >
    <slot />
  </NavigationMenuPrimitive.Link>
</template>
