<script setup lang="ts">
import { Menu as MenuPrimitive } from '@hamur/ui-vue/menu'
</script>

<template>
  <MenuPrimitive.RadioGroup data-slot="dropdown-menu-radio-group">
    <slot />
  </MenuPrimitive.RadioGroup>
</template>
