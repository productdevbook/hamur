<script setup lang="ts">
import { provide } from 'vue'
import { Drawer as DrawerPrimitive } from '@hamur/ui-vue/drawer'
import type { DrawerSnapPoint, DrawerSwipeDirection } from '@hamur/ui-vue/drawer'

const props = withDefaults(
  defineProps<{
    modal?: boolean | 'trap-focus'
    showSwipeHandle?: boolean
    snapPoints?: DrawerSnapPoint[]
    swipeDirection?: DrawerSwipeDirection
  }>(),
  { modal: true, showSwipeHandle: false, snapPoints: undefined, swipeDirection: 'down' },
)

// The root's props that `DrawerContent` writes as base-vega's attributes (as in shadcn), provided
// as `'drawer'`; it holds the props only, no state.
provide('drawer', props)
</script>

<template>
  <DrawerPrimitive.Root
    v-slot="slotProps"
    :modal="modal"
    :snap-points="snapPoints"
    :swipe-direction="swipeDirection"
  >
    <slot v-bind="slotProps" />
  </DrawerPrimitive.Root>
</template>
