<script setup lang="ts">
import { ContextMenu } from '@hamur/ui-vue/context-menu'
</script>

<template>
  <ContextMenu.Root>
    <ContextMenu.Trigger class="context-area">Right click here</ContextMenu.Trigger>
    <ContextMenu.Portal>
      <ContextMenu.Positioner>
        <ContextMenu.Popup class="menu">
          <ContextMenu.Item class="menu-item">Add to Library</ContextMenu.Item>
          <ContextMenu.SubmenuRoot>
            <ContextMenu.SubmenuTrigger class="menu-item"
              >Add to Playlist</ContextMenu.SubmenuTrigger
            >
            <ContextMenu.Portal>
              <ContextMenu.Positioner :align-offset="-4" :side-offset="-4">
                <ContextMenu.Popup class="menu">
                  <ContextMenu.Item class="menu-item">Get Up!</ContextMenu.Item>
                  <ContextMenu.Item class="menu-item">Inside Out</ContextMenu.Item>
                  <ContextMenu.Item class="menu-item">Night Beats</ContextMenu.Item>
                  <ContextMenu.Separator class="menu-separator" />
                  <ContextMenu.Item class="menu-item">New playlist…</ContextMenu.Item>
                </ContextMenu.Popup>
              </ContextMenu.Positioner>
            </ContextMenu.Portal>
          </ContextMenu.SubmenuRoot>
          <ContextMenu.Separator class="menu-separator" />
          <ContextMenu.Item class="menu-item">Play Next</ContextMenu.Item>
          <ContextMenu.Item class="menu-item">Play Last</ContextMenu.Item>
          <ContextMenu.Separator class="menu-separator" />
          <ContextMenu.Item class="menu-item">Favorite</ContextMenu.Item>
          <ContextMenu.Item class="menu-item">Share</ContextMenu.Item>
        </ContextMenu.Popup>
      </ContextMenu.Positioner>
    </ContextMenu.Portal>
  </ContextMenu.Root>
</template>
