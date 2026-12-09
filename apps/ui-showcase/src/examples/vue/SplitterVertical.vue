<script setup lang="ts">
import { Splitter } from '@hamur/ui-vue/splitter'
</script>

<template>
  <Splitter.Root class="splitter splitter-tall" orientation="vertical">
    <Splitter.Panel
      value="editor"
      aria-label="Editor"
      :default-size="60"
      :min-size="25"
      class="splitter-panel"
    >
      <div class="splitter-pane">
        <p class="splitter-pane-title">Editor</p>
        <p class="muted">The line moves with ArrowUp and ArrowDown.</p>
      </div>
    </Splitter.Panel>
    <Splitter.Separator class="splitter-separator" />
    <Splitter.Panel value="terminal" aria-label="Terminal" :min-size="20" class="splitter-panel">
      <div class="splitter-pane">
        <p class="splitter-pane-title">Terminal</p>
        <p class="muted">$ bun test</p>
      </div>
    </Splitter.Panel>
  </Splitter.Root>
</template>
