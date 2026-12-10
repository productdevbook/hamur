<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { inject } from 'vue'
import { Drawer as DrawerPrimitive } from '@hamur/ui-vue/drawer'
import type { DrawerSnapPoint, DrawerSwipeDirection } from '@hamur/ui-vue/drawer'
import {
  drawerContentClassName,
  drawerPopupClassName,
  drawerViewportClassName,
} from '../../styles/drawer.ts'
import { cn } from '../../styles/utils.ts'
import DrawerOverlay from './DrawerOverlay.vue'
import DrawerPortal from './DrawerPortal.vue'
import DrawerSwipeHandle from './DrawerSwipeHandle.vue'

// `class` and every other attribute go to the popup, as base-vega's `className` and props do.
defineOptions({ inheritAttrs: false })

const props = defineProps<{ class?: HTMLAttributes['class'] }>()

// The props of the enclosing Drawer (Drawer.vue); outside one, the root's defaults.
const drawer = inject<{
  modal: boolean | 'trap-focus'
  showSwipeHandle: boolean
  snapPoints?: DrawerSnapPoint[]
  swipeDirection: DrawerSwipeDirection
}>('drawer', { modal: true, showSwipeHandle: false, swipeDirection: 'down' })

const hasSnapPoints = () => drawer.snapPoints != null && drawer.snapPoints.length > 0
const swipeAxis = () =>
  drawer.swipeDirection === 'down' || drawer.swipeDirection === 'up' ? 'y' : 'x'
</script>

<template>
  <DrawerPortal>
    <DrawerOverlay
      v-if="drawer.modal === true"
      :data-snap-points="hasSnapPoints() ? '' : undefined"
    />
    <DrawerPrimitive.Viewport
      data-slot="drawer-viewport"
      :data-modal="String(drawer.modal)"
      :class="drawerViewportClassName"
    >
      <DrawerPrimitive.Popup
        v-bind="$attrs"
        data-slot="drawer-popup"
        :data-swipe-axis="swipeAxis()"
        :data-snap-points="hasSnapPoints() ? '' : undefined"
        :class="cn(drawerPopupClassName, props.class)"
      >
        <DrawerSwipeHandle v-if="drawer.showSwipeHandle" />
        <DrawerPrimitive.Content data-slot="drawer-content" :class="drawerContentClassName">
          <slot />
        </DrawerPrimitive.Content>
      </DrawerPrimitive.Popup>
    </DrawerPrimitive.Viewport>
  </DrawerPortal>
</template>
