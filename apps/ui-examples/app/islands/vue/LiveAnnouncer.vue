<script setup lang="ts">
import { ref } from 'vue'
import { LiveAnnouncer, announce } from '@hamur/ui-vue/live-announcer'
import { play } from './_play'

const items = ref<string[]>([])
const said = ref('Nothing yet')

function add() {
  items.value.push(`Item ${items.value.length + 1}`)
  announce('Item added')
  said.value = 'Item added (polite)'
}

function fail() {
  announce('Could not add item', { politeness: 'assertive' })
  said.value = 'Could not add item (assertive)'
}
</script>

<template>
  <div class="stack">
    <LiveAnnouncer v-bind="play('LiveAnnouncer')" />
    <div class="actions">
      <button class="button" type="button" @click="add">Add item</button>
      <button class="button danger" type="button" @click="fail">Add with error</button>
    </div>
    <ul class="la-list">
      <li v-for="item in items" :key="item">{{ item }}</li>
    </ul>
    <p class="muted">
      Announced: <span class="la-said">{{ said }}</span>
    </p>
  </div>
</template>
