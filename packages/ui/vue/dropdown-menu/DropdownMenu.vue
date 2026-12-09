<script setup lang="ts">
import { Menu as MenuPrimitive } from '@hamur/ui-vue/menu'
</script>

<template>
  <MenuPrimitive.Root v-slot="slotProps">
    <slot v-bind="slotProps" />
  </MenuPrimitive.Root>
</template>
