<script setup lang="ts">
import { Drawer as DrawerPrimitive } from '@hamur/ui-vue/drawer'
</script>

<template>
  <DrawerPrimitive.Trigger data-slot="drawer-trigger">
    <slot />
  </DrawerPrimitive.Trigger>
</template>
