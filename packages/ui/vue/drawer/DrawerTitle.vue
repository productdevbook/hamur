<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Drawer as DrawerPrimitive } from '@hamur/ui-vue/drawer'
import { drawerTitleClassName } from '../../styles/drawer.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <DrawerPrimitive.Title data-slot="drawer-title" :class="cn(drawerTitleClassName, props.class)">
    <slot />
  </DrawerPrimitive.Title>
</template>
