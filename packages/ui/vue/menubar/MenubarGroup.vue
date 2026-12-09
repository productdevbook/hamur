<script setup lang="ts">
import { DropdownMenuGroup } from '../dropdown-menu'
</script>

<template>
  <DropdownMenuGroup data-slot="menubar-group">
    <slot />
  </DropdownMenuGroup>
</template>
