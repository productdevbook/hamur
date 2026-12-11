<script setup lang="ts">
import { Splitter } from '@hamur/ui-vue/splitter'
</script>

<template>
  <Splitter.Root class="splitter splitter-tall">
    <Splitter.Panel
      value="explorer"
      aria-label="Explorer"
      :default-size="30"
      :min-size="20"
      class="splitter-panel"
    >
      <div class="splitter-pane">
        <p class="splitter-pane-title">Explorer</p>
        <p class="muted">src</p>
      </div>
    </Splitter.Panel>
    <Splitter.Separator class="splitter-separator" />
    <Splitter.Panel value="workspace" :min-size="40" class="splitter-panel">
      <Splitter.Root class="splitter-inner" orientation="vertical">
        <Splitter.Panel
          value="editor"
          aria-label="Editor"
          :default-size="65"
          :min-size="25"
          class="splitter-panel"
        >
          <div class="splitter-pane">
            <p class="splitter-pane-title">Editor</p>
            <p class="muted">A Root inside a Panel</p>
          </div>
        </Splitter.Panel>
        <Splitter.Separator class="splitter-separator" />
        <Splitter.Panel
          value="terminal"
          aria-label="Terminal"
          :min-size="20"
          class="splitter-panel"
        >
          <div class="splitter-pane">
            <p class="splitter-pane-title">Terminal</p>
          </div>
        </Splitter.Panel>
      </Splitter.Root>
    </Splitter.Panel>
  </Splitter.Root>
</template>
