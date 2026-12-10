<script setup lang="ts">
import { Menu as MenuPrimitive } from '@hamur/ui-vue/menu'
</script>

<template>
  <MenuPrimitive.Portal data-slot="dropdown-menu-portal">
    <slot />
  </MenuPrimitive.Portal>
</template>
