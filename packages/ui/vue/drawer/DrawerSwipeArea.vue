<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Drawer as DrawerPrimitive } from '@hamur/ui-vue/drawer'
import { drawerSwipeAreaClassName } from '../../styles/drawer.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <DrawerPrimitive.SwipeArea
    data-slot="drawer-swipe-area"
    :class="cn(drawerSwipeAreaClassName, props.class)"
  >
    <slot />
  </DrawerPrimitive.SwipeArea>
</template>
