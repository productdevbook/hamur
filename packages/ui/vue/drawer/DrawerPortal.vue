<script setup lang="ts">
import { Drawer as DrawerPrimitive } from '@hamur/ui-vue/drawer'
</script>

<template>
  <DrawerPrimitive.Portal data-slot="drawer-portal">
    <slot />
  </DrawerPrimitive.Portal>
</template>
