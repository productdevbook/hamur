<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { NavigationMenu as NavigationMenuPrimitive } from '@hamur/ui-vue/navigation-menu'
import {
  navigationMenuPopupClassName,
  navigationMenuPositionerClassName,
  navigationMenuViewportClassName,
} from '../../styles/navigation-menu.ts'
import { cn } from '../../styles/utils.ts'

// Every attribute goes to the positioner, as React's `...props`.
defineOptions({ inheritAttrs: false })

const props = withDefaults(
  defineProps<{
    class?: HTMLAttributes['class']
    side?: 'top' | 'bottom' | 'left' | 'right' | 'inline-start' | 'inline-end'
    sideOffset?: number
    align?: 'start' | 'center' | 'end'
    alignOffset?: number
  }>(),
  { side: 'bottom', sideOffset: 8, align: 'start', alignOffset: 0 },
)
</script>

<template>
  <NavigationMenuPrimitive.Portal>
    <NavigationMenuPrimitive.Positioner
      :side="side"
      :side-offset="sideOffset"
      :align="align"
      :align-offset="alignOffset"
      :class="cn(navigationMenuPositionerClassName, props.class)"
      v-bind="$attrs"
    >
      <NavigationMenuPrimitive.Popup :class="navigationMenuPopupClassName">
        <NavigationMenuPrimitive.Viewport :class="navigationMenuViewportClassName" />
      </NavigationMenuPrimitive.Popup>
    </NavigationMenuPrimitive.Positioner>
  </NavigationMenuPrimitive.Portal>
</template>
