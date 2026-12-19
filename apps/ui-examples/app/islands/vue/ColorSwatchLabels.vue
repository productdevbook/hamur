<script setup lang="ts">
import { ColorSwatch } from '@hamur/ui-vue/color-swatch'
import { play } from './_play'

const labels = {
  colorBlue: 'sky',
  transparentColorName: '{color}, {percent} see-through',
  noColor: 'Not set',
}
const colors = [
  { color: '#6699cc', caption: 'sky' },
  { color: 'rgb(229 72 77 / 0.5)', caption: 'red, 50% see-through' },
  { color: null, caption: 'Not set' },
]
</script>

<template>
  <ul class="color-swatch-list">
    <li v-for="item in colors" :key="item.caption">
      <ColorSwatch.Root
        class="color-swatch color-swatch-large"
        :color="item.color"
        :labels="labels"
        v-bind="play('Root')"
      />
      <span class="muted">{{ item.caption }}</span>
    </li>
  </ul>
</template>
