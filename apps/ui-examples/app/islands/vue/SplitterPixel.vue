<script setup lang="ts">
import { Splitter } from '@hamur/ui-vue/splitter'
</script>

<template>
  <Splitter.Root class="splitter splitter-resizable" step="10px" large-step="50px">
    <Splitter.Panel
      value="sidebar"
      aria-label="Sidebar"
      default-size="140px"
      min-size="100px"
      max-size="200px"
      resize-behavior="preserve-pixel-size"
      class="splitter-panel"
    >
      <div class="splitter-pane">
        <p class="splitter-pane-title">Sidebar</p>
        <p class="muted">100 to 200 px</p>
      </div>
    </Splitter.Panel>
    <Splitter.Separator class="splitter-separator" />
    <Splitter.Panel value="main" aria-label="Main" min-size="120px" class="splitter-panel">
      <div class="splitter-pane">
        <p class="splitter-pane-title">Main</p>
        <p class="muted">Resize the box from its corner: the sidebar keeps its width.</p>
      </div>
    </Splitter.Panel>
  </Splitter.Root>
</template>
