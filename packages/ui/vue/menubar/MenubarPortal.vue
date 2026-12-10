<script setup lang="ts">
import { DropdownMenuPortal } from '../dropdown-menu'
</script>

<template>
  <DropdownMenuPortal data-slot="menubar-portal">
    <slot />
  </DropdownMenuPortal>
</template>
