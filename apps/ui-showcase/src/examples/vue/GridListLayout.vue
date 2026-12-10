<script setup lang="ts">
import { GridList } from '@hamur/ui-vue/grid-list'
import { play } from '../play'

const albums = [
  { value: 'dawn', name: 'Dawn', count: '24 photos' },
  { value: 'harbor', name: 'Harbor', count: '18 photos' },
  { value: 'forest', name: 'Forest', count: '41 photos' },
  { value: 'desert', name: 'Desert', count: '12 photos' },
  { value: 'city', name: 'City', count: '57 photos' },
  { value: 'snow', name: 'Snow', count: '9 photos' },
  { value: 'garden', name: 'Garden', count: '33 photos' },
  { value: 'coast', name: 'Coast', count: '27 photos' },
]
</script>

<template>
  <GridList.Root
    class="grid-list grid-list-cards"
    aria-label="Albums"
    layout="grid"
    selectable
    default-value="forest"
    v-bind="play('Root')"
  >
    <GridList.Item
      v-for="album in albums"
      :key="album.value"
      :value="album.value"
      class="grid-list-item"
      v-bind="play('Item')"
    >
      <GridList.ItemContent class="grid-list-cell grid-list-card" v-bind="play('ItemContent')">
        <span class="grid-list-cover" aria-hidden="true" />
        <GridList.ItemText class="grid-list-text" v-bind="play('ItemText')">{{
          album.name
        }}</GridList.ItemText>
        <GridList.ItemDescription class="grid-list-description" v-bind="play('ItemDescription')">{{
          album.count
        }}</GridList.ItemDescription>
      </GridList.ItemContent>
    </GridList.Item>
  </GridList.Root>
</template>
