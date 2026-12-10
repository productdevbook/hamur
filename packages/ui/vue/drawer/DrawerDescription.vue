<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Drawer as DrawerPrimitive } from '@hamur/ui-vue/drawer'
import { drawerDescriptionClassName } from '../../styles/drawer.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <DrawerPrimitive.Description
    data-slot="drawer-description"
    :class="cn(drawerDescriptionClassName, props.class)"
  >
    <slot />
  </DrawerPrimitive.Description>
</template>
