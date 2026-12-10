<script setup lang="ts">
import { Menu } from '@hamur/ui-vue/menu'
</script>

<template>
  <Menu.FilterProvider>
    <Menu.Root>
      <Menu.Trigger class="button">Add label</Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner :side-offset="6">
          <Menu.Popup class="menu">
            <Menu.Input class="input" aria-label="Filter labels" placeholder="Filter labels" />
            <Menu.List>
              <Menu.Item class="menu-item">Bug</Menu.Item>
              <Menu.Item class="menu-item">Documentation</Menu.Item>
              <Menu.Item class="menu-item">Enhancement</Menu.Item>
              <Menu.Item class="menu-item">Question</Menu.Item>
            </Menu.List>
            <Menu.Empty class="muted">No labels found</Menu.Empty>
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  </Menu.FilterProvider>
</template>
