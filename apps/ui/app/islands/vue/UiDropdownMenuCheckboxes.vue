<script setup lang="ts">
import { h } from 'vue'
import { Button } from '@hamur/ui/vue/button'
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@hamur/ui/vue/dropdown-menu'

const outline = h(Button, { variant: 'outline' })
</script>

<template>
  <DropdownMenu>
    <DropdownMenuTrigger :render="outline">Open</DropdownMenuTrigger>
    <DropdownMenuContent class="w-56">
      <DropdownMenuGroup>
        <DropdownMenuLabel>Appearance</DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuCheckboxItem :default-checked="true">Status Bar</DropdownMenuCheckboxItem>
        <DropdownMenuCheckboxItem disabled>Activity Bar</DropdownMenuCheckboxItem>
        <DropdownMenuCheckboxItem>Panel</DropdownMenuCheckboxItem>
      </DropdownMenuGroup>
    </DropdownMenuContent>
  </DropdownMenu>
</template>
