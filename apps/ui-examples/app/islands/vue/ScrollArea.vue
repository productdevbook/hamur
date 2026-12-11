<script setup lang="ts">
import { ScrollArea } from '@hamur/ui-vue/scroll-area'
import { play } from './_play'

const paragraphs = [
  'Vernacular architecture is building done outside any academic tradition, and without professional guidance.',
  'It is not a particular movement or style, but a broad category of building types, methods of construction and places, both historical and extant.',
  'It usually serves immediate, local needs, is constrained by the materials of its region and reflects local traditions and practices.',
  'More recently it has been examined by designers and the building industry in an effort to be more energy conscious.',
]
</script>

<template>
  <ScrollArea.Root class="scroll-area" v-bind="play('Root')">
    <ScrollArea.Viewport class="scroll-viewport" v-bind="play('Viewport')">
      <ScrollArea.Content class="scroll-content" v-bind="play('Content')">
        <p v-for="text in paragraphs" :key="text">{{ text }}</p>
      </ScrollArea.Content>
    </ScrollArea.Viewport>
    <ScrollArea.Scrollbar class="scrollbar" v-bind="play('Scrollbar')">
      <ScrollArea.Thumb class="scroll-thumb" v-bind="play('Thumb')" />
    </ScrollArea.Scrollbar>
  </ScrollArea.Root>
</template>
