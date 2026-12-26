<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { NavigationMenu as NavigationMenuPrimitive } from '@hamur/ui-vue/navigation-menu'
import { navigationMenuClassName } from '../../styles/navigation-menu.ts'
import { cn } from '../../styles/utils.ts'
import NavigationMenuPositioner from './NavigationMenuPositioner.vue'

const props = withDefaults(
  defineProps<{
    positionerProps?: Pick<
      InstanceType<typeof NavigationMenuPrimitive.Positioner>['$props'],
      | 'anchor'
      | 'positionMethod'
      | 'collisionBoundary'
      | 'collisionPadding'
      | 'sticky'
      | 'arrowPadding'
      | 'disableAnchorTracking'
      | 'collisionAvoidance'
    >
    class?: HTMLAttributes['class']
    align?: 'start' | 'center' | 'end'
  }>(),
  { align: 'start' },
)
</script>

<template>
  <NavigationMenuPrimitive.Root
    v-slot="slotProps"
    data-slot="navigation-menu"
    :class="cn(navigationMenuClassName, props.class)"
  >
    <slot v-bind="slotProps" />
    <NavigationMenuPositioner :align="align" v-bind="props.positionerProps" />
  </NavigationMenuPrimitive.Root>
</template>
