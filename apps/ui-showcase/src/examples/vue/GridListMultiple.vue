<script setup lang="ts">
import { ref } from 'vue'
import { GridList } from '@hamur/ui-vue/grid-list'
import { play } from '../play'

const people = [
  { value: 'ada', name: 'Ada Lovelace', email: 'ada@example.com' },
  { value: 'grace', name: 'Grace Hopper', email: 'grace@example.com' },
  { value: 'alan', name: 'Alan Turing', email: 'alan@example.com', away: true },
  { value: 'katherine', name: 'Katherine Johnson', email: 'katherine@example.com' },
  { value: 'edsger', name: 'Edsger Dijkstra', email: 'edsger@example.com' },
]
const value = ref<string[]>(['ada'])
</script>

<template>
  <div class="stack">
    <GridList.Root
      v-model:value="value"
      class="grid-list"
      aria-label="Recipients"
      selectable
      multiple
      v-bind="play('Root')"
    >
      <GridList.Item
        v-for="person in people"
        :key="person.value"
        :value="person.value"
        :disabled="person.away"
        class="grid-list-item"
        v-bind="play('Item')"
      >
        <GridList.ItemContent class="grid-list-cell" v-bind="play('ItemContent')">
          <GridList.ItemIndicator
            keep-mounted
            class="grid-list-check"
            v-bind="play('ItemIndicator')"
          >
            <svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true">
              <path d="M3 8.5l3.5 3.5 6.5-8" />
            </svg>
          </GridList.ItemIndicator>
          <span class="grid-list-body">
            <GridList.ItemText class="grid-list-text" v-bind="play('ItemText')">{{
              person.name
            }}</GridList.ItemText>
            <GridList.ItemDescription
              class="grid-list-description"
              v-bind="play('ItemDescription')"
              >{{ person.away ? 'Away until Monday' : person.email }}</GridList.ItemDescription
            >
          </span>
        </GridList.ItemContent>
      </GridList.Item>
    </GridList.Root>
    <p class="muted">Selected: {{ value.join(', ') || 'none' }}</p>
  </div>
</template>
