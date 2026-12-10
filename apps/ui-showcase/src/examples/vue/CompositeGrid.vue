<script setup lang="ts">
import { ref } from 'vue'
import { Composite } from '@hamur/ui-vue/composite'

const rows = [
  ['Top left', 'Top', 'Top right'],
  ['Left', 'Center', 'Right'],
  ['Bottom left', 'Bottom', 'Bottom right'],
]
const cells = rows.flat()
const align = ref(4)
</script>

<template>
  <div class="stack">
    <Composite.Root
      class="composite-grid"
      role="grid"
      aria-label="Alignment"
      :cols="3"
      :loop-focus="false"
      enable-home-and-end-keys
      :default-highlighted-index="4"
      @highlighted-index-change="(index) => (align = index)"
    >
      <div v-for="(row, r) in rows" :key="r" class="composite-row" role="row">
        <Composite.Item
          v-for="(cell, c) in row"
          :key="cell"
          class="composite-cell"
          role="gridcell"
          :aria-label="cell"
          :aria-selected="align === r * 3 + c"
        />
      </div>
    </Composite.Root>
    <p class="muted">Alignment: {{ cells[align] }}</p>
  </div>
</template>
