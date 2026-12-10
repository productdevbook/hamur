<script setup lang="ts">
import { Menu as MenuPrimitive } from '@hamur/ui-vue/menu'
</script>

<template>
  <MenuPrimitive.Trigger data-slot="dropdown-menu-trigger">
    <slot />
  </MenuPrimitive.Trigger>
</template>
