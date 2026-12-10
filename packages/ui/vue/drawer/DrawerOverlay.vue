<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Drawer as DrawerPrimitive } from '@hamur/ui-vue/drawer'
import { drawerOverlayClassName } from '../../styles/drawer.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <DrawerPrimitive.Backdrop
    data-slot="drawer-overlay"
    :class="cn(drawerOverlayClassName, props.class)"
  >
    <slot />
  </DrawerPrimitive.Backdrop>
</template>
