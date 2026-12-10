<script setup lang="ts">
import { DropdownMenuSub } from '../dropdown-menu'
</script>

<template>
  <DropdownMenuSub v-slot="slotProps">
    <slot v-bind="slotProps" />
  </DropdownMenuSub>
</template>
