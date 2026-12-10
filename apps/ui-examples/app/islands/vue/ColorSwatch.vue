<script setup lang="ts">
import { ColorSwatch } from '@hamur/ui-vue/color-swatch'
import { play } from './_play'

const colors = [
  { color: '#6699cc', caption: '#6699cc' },
  { color: 'rgb(229 72 77 / 0.5)', caption: 'Red at 50%' },
  { color: null, caption: 'None' },
]
</script>

<template>
  <ul class="color-swatch-list">
    <li v-for="item in colors" :key="item.caption">
      <ColorSwatch.Root
        class="color-swatch color-swatch-large"
        :color="item.color"
        v-bind="play('Root')"
      />
      <span class="muted">{{ item.caption }}</span>
    </li>
  </ul>
</template>
