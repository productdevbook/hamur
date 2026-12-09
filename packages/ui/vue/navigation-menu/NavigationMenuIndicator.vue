<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { NavigationMenu as NavigationMenuPrimitive } from '@hamur/ui-vue/navigation-menu'
import {
  navigationMenuIndicatorArrowClassName,
  navigationMenuIndicatorClassName,
} from '../../styles/navigation-menu.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <NavigationMenuPrimitive.Icon
    data-slot="navigation-menu-indicator"
    :class="cn(navigationMenuIndicatorClassName, props.class)"
  >
    <div :class="navigationMenuIndicatorArrowClassName" />
  </NavigationMenuPrimitive.Icon>
</template>
