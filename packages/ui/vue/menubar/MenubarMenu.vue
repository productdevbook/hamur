<script setup lang="ts">
import { DropdownMenu } from '../dropdown-menu'
</script>

<template>
  <DropdownMenu v-slot="slotProps">
    <slot v-bind="slotProps" />
  </DropdownMenu>
</template>
