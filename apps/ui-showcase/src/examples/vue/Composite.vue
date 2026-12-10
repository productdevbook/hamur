<script setup lang="ts">
import { h, ref } from 'vue'
import { Composite } from '@hamur/ui-vue/composite'
import { play } from '../play'

const last = ref('nothing yet')
const button = h('button', { type: 'button' })
const input = h('input')
</script>

<template>
  <div class="stack">
    <Composite.Root
      class="toolbar"
      role="toolbar"
      aria-label="Text formatting"
      orientation="horizontal"
      enable-home-and-end-keys
      v-bind="play('Root')"
    >
      <Composite.Item
        class="toolbar-button"
        :render="button"
        @click="last = 'Bold'"
        v-bind="play('Item')"
      >
        Bold
      </Composite.Item>
      <Composite.Item
        class="toolbar-button"
        :render="button"
        @click="last = 'Italic'"
        v-bind="play('Item')"
      >
        Italic
      </Composite.Item>
      <Composite.Item
        class="toolbar-button"
        :render="button"
        @click="last = 'Underline'"
        v-bind="play('Item')"
      >
        Underline
      </Composite.Item>
      <Composite.Item class="toolbar-button" :render="button" disabled v-bind="play('Item')">
        Strike
      </Composite.Item>
      <Composite.Item
        class="input toolbar-input"
        :render="input"
        aria-label="Font size"
        value="14"
        v-bind="play('Item')"
      />
    </Composite.Root>
    <p class="muted">Last pressed: {{ last }}</p>
  </div>
</template>
