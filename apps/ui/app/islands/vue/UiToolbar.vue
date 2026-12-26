<script setup lang="ts">
import {
  Toolbar,
  ToolbarButton,
  ToolbarGroup,
  ToolbarLink,
  ToolbarSeparator,
} from '@hamur/ui/vue/toolbar'
</script>

<!-- shadcn has no Toolbar; the content follows the headless Toolbar's demo. -->
<template>
  <Toolbar aria-label="Formatting" class="max-w-full overflow-x-auto">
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
