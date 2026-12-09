<script setup lang="ts">
import { Menu as MenuPrimitive } from '@hamur/ui-vue/menu'
</script>

<template>
  <MenuPrimitive.Group data-slot="dropdown-menu-group">
    <slot />
  </MenuPrimitive.Group>
</template>
