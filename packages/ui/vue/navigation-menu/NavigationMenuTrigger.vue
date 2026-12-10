<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { NavigationMenu as NavigationMenuPrimitive } from '@hamur/ui-vue/navigation-menu'
import {
  navigationMenuTriggerClassName,
  navigationMenuTriggerIconClassName,
} from '../../styles/navigation-menu.ts'
import { cn } from '../../styles/utils.ts'
import { navigationMenuTriggerStyle } from '.'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <NavigationMenuPrimitive.Trigger
    data-slot="navigation-menu-trigger"
    :class="cn(navigationMenuTriggerStyle(), navigationMenuTriggerClassName, props.class)"
  >
    <slot />{{ ' '
    }}<svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
      :class="navigationMenuTriggerIconClassName"
    >
      <path d="m6 9 6 6 6-6" />
    </svg>
  </NavigationMenuPrimitive.Trigger>
</template>
