<script setup lang="ts">
import { ref } from 'vue'
import { Virtualizer, type VirtualizerActions } from '@hamur/ui-vue/virtualizer'

type Align = 'auto' | 'start' | 'center' | 'end'

const aligns: Align[] = ['auto', 'start', 'center', 'end']
const COUNT = 10000
const rows = Array.from({ length: COUNT }, (_, index) => index)
const notes = ['', 'A second line of detail for this row.', '']
const virtualizer = ref<VirtualizerActions | null>(null)
const index = ref(5000)
const align = ref<Align>('start')
const range = ref({ start: 0, end: 15 })
function setIndex(event: Event) {
  const next = Number((event.target as HTMLInputElement).value) || 0
  index.value = Math.min(COUNT - 1, Math.max(0, next))
}
</script>

<template>
  <div class="stack">
    <div class="virtualizer-controls">
      <label class="field">
        Row
        <input
          class="input"
          type="number"
          min="0"
          :max="COUNT - 1"
          :value="index"
          @input="setIndex"
        />
      </label>
      <label class="field">
        Align
        <select v-model="align" class="input">
          <option v-for="value in aligns" :key="value" :value="value">{{ value }}</option>
        </select>
      </label>
      <button class="button" type="button" @click="virtualizer?.scrollToIndex(index, { align })">
        Scroll
      </button>
    </div>
    <Virtualizer
      ref="virtualizer"
      class="virtualizer-list"
      style="height: 280px"
      role="list"
      aria-label="Rows"
      tabindex="0"
      :items="rows"
      :estimated-item-height="40"
      @range-change="range = $event"
    >
      <template #default="{ item, props }">
        <div v-bind="props" role="listitem" class="virtualizer-row" :data-row="item">
          <span>Row {{ item }}</span>
          <span v-if="notes[item % notes.length]" class="virtualizer-row-meta">{{
            notes[item % notes.length]
          }}</span>
        </div>
      </template>
    </Virtualizer>
    <p class="muted">Rendered rows {{ range.start }} to {{ range.end - 1 }}</p>
  </div>
</template>
