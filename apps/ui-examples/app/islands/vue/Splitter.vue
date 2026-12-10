<script setup lang="ts">
import { Splitter } from '@hamur/ui-vue/splitter'
import { play } from './_play'
</script>

<template>
  <Splitter.Root class="splitter" v-bind="play('Root')">
    <Splitter.Panel
      value="files"
      aria-label="Files"
      :default-size="35"
      :min-size="20"
      class="splitter-panel"
      v-bind="play('Panel')"
    >
      <div class="splitter-pane">
        <p class="splitter-pane-title">Files</p>
        <p class="muted">index.ts</p>
        <p class="muted">styles.css</p>
      </div>
    </Splitter.Panel>
    <Splitter.Separator class="splitter-separator" v-bind="play('Separator')" />
    <Splitter.Panel
      value="editor"
      aria-label="Editor"
      :min-size="30"
      class="splitter-panel"
      v-bind="play('Panel')"
    >
      <div class="splitter-pane">
        <p class="splitter-pane-title">Editor</p>
        <p class="muted">Drag the line, or focus it and press the arrow keys.</p>
      </div>
    </Splitter.Panel>
  </Splitter.Root>
</template>
