<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { NavigationMenu as NavigationMenuPrimitive } from '@hamur/ui-vue/navigation-menu'
import { navigationMenuContentClassName } from '../../styles/navigation-menu.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <NavigationMenuPrimitive.Content
    data-slot="navigation-menu-content"
    :class="cn(navigationMenuContentClassName, props.class)"
  >
    <slot />
  </NavigationMenuPrimitive.Content>
</template>
