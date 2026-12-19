<script setup lang="ts">
import { ref } from 'vue'
import { Toolbar } from '@hamur/ui-vue/toolbar'
import { play } from './_play'

const TOOLS = ['Select', 'Pen', 'Eraser']
const ZOOM = ['Zoom in', 'Zoom out']
const last = ref('nothing yet')
</script>

<template>
  <div class="stack">
    <Toolbar.Root
      class="toolbar toolbar-vertical"
      aria-label="Drawing tools"
      orientation="vertical"
      v-bind="play('Root')"
    >
      <Toolbar.Group class="toolbar-group" aria-label="Tools" v-bind="play('Group')">
        <Toolbar.Button
          v-for="name in TOOLS"
          :key="name"
          class="toolbar-button"
          @click="last = name"
          v-bind="play('Button')"
          >{{ name }}</Toolbar.Button
        >
      </Toolbar.Group>
      <Toolbar.Separator class="toolbar-separator" v-bind="play('Separator')" />
      <Toolbar.Button
        v-for="name in ZOOM"
        :key="name"
        class="toolbar-button"
        @click="last = name"
        v-bind="play('Button')"
        >{{ name }}</Toolbar.Button
      >
    </Toolbar.Root>
    <p class="muted">Last pressed: {{ last }}</p>
  </div>
</template>
