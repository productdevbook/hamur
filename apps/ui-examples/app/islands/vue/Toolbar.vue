<script setup lang="ts">
import { ref } from 'vue'
import { Toolbar } from '@hamur/ui-vue/toolbar'
import { play } from './_play'

const last = ref('nothing yet')
</script>

<template>
  <div class="stack">
    <Toolbar.Root class="toolbar" aria-label="Formatting" v-bind="play('Root')">
      <Toolbar.Group class="toolbar-group" aria-label="Text style" v-bind="play('Group')">
        <Toolbar.Button class="toolbar-button" @click="last = 'Bold'" v-bind="play('Button')"
          >Bold</Toolbar.Button
        >
        <Toolbar.Button class="toolbar-button" @click="last = 'Italic'" v-bind="play('Button')"
          >Italic</Toolbar.Button
        >
      </Toolbar.Group>
      <Toolbar.Separator class="toolbar-separator" v-bind="play('Separator')" />
      <Toolbar.Button
        class="toolbar-button"
        disabled
        @click="last = 'Strike'"
        v-bind="play('Button')"
      >
        Strike
      </Toolbar.Button>
      <Toolbar.Separator class="toolbar-separator" v-bind="play('Separator')" />
      <Toolbar.Input
        class="input toolbar-input"
        aria-label="Font size"
        value="14"
        v-bind="play('Input')"
      />
      <Toolbar.Link class="toolbar-link" href="#toolbar" v-bind="play('Link')"
        >Edited 51m ago</Toolbar.Link
      >
    </Toolbar.Root>
    <p class="muted">Last pressed: {{ last }}</p>
  </div>
</template>
