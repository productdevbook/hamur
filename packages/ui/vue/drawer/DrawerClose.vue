<script setup lang="ts">
import { Drawer as DrawerPrimitive } from '@hamur/ui-vue/drawer'
</script>

<template>
  <DrawerPrimitive.Close data-slot="drawer-close">
    <slot />
  </DrawerPrimitive.Close>
</template>
