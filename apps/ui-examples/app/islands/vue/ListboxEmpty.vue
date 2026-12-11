<script setup lang="ts">
import { ref } from 'vue'
import { Listbox } from '@hamur/ui-vue/listbox'
import { play } from './_play'

const results = [
  { value: 'report', label: 'Report.pdf' },
  { value: 'budget', label: 'Budget.xlsx' },
  { value: 'notes', label: 'Notes.txt' },
]
const shown = ref(false)
</script>

<template>
  <div class="field">
    <div id="listbox-results-label" class="listbox-label">Results</div>
    <Listbox.Root class="listbox" aria-labelledby="listbox-results-label" v-bind="play('Root')">
      <Listbox.Empty class="listbox-empty" v-bind="play('Empty')">No results</Listbox.Empty>
      <template v-if="shown">
        <Listbox.Item
          v-for="result in results"
          :key="result.value"
          :value="result.value"
          class="listbox-item"
          v-bind="play('Item')"
        >
          <Listbox.ItemIndicator class="listbox-item-indicator" v-bind="play('ItemIndicator')"
            >✓</Listbox.ItemIndicator
          >
          <Listbox.ItemText class="listbox-item-text" v-bind="play('ItemText')">{{
            result.label
          }}</Listbox.ItemText>
        </Listbox.Item>
      </template>
    </Listbox.Root>
    <button class="button" type="button" @click="shown = !shown">
      {{ shown ? 'Remove items' : 'Add items' }}
    </button>
  </div>
</template>
