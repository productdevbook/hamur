<script setup lang="ts">
import {
  Toolbar,
  ToolbarButton,
  ToolbarGroup,
  ToolbarLink,
  ToolbarSeparator,
} from '@/components/ui/toolbar'
</script>

<!-- shadcn has no Toolbar; the content follows the headless Toolbar's demo. -->
<template>
  <Toolbar aria-label="Formatting">
    <ToolbarGroup aria-label="Text style">
      <ToolbarButton>Bold</ToolbarButton>
      <ToolbarButton>Italic</ToolbarButton>
      <ToolbarButton>Underline</ToolbarButton>
    </ToolbarGroup>
    <ToolbarSeparator />
    <ToolbarGroup aria-label="Alignment">
      <ToolbarButton>Left</ToolbarButton>
      <ToolbarButton>Center</ToolbarButton>
      <ToolbarButton>Right</ToolbarButton>
    </ToolbarGroup>
    <ToolbarSeparator />
    <ToolbarLink href="#">Edited 51m ago</ToolbarLink>
  </Toolbar>
</template>
