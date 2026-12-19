<script setup lang="ts">
import { computed, ref } from 'vue'
import { Checkbox } from '@hamur/ui-vue/checkbox'
import { play } from './_play'

const files = ['report.pdf', 'budget.xlsx', 'notes.txt']
const selected = ref(['budget.xlsx'])
const all = computed(() => selected.value.length === files.length)
const mixed = computed(() => selected.value.length > 0 && !all.value)

function toggle(file: string, next: boolean) {
  selected.value = next ? [...selected.value, file] : selected.value.filter((name) => name !== file)
}
</script>

<template>
  <div class="stack">
    <div class="checkbox-tree">
      <label class="row">
        <Checkbox.Root
          aria-label="Select all"
          class="checkbox"
          :checked="all"
          :indeterminate="mixed"
          @checked-change="(next: boolean) => (selected = next ? [...files] : [])"
          v-bind="play('Root')"
        >
          <Checkbox.Indicator class="checkbox-indicator" v-bind="play('Indicator')">
            <span class="checkbox-check">✓</span>
            <span class="checkbox-dash">–</span>
          </Checkbox.Indicator>
        </Checkbox.Root>
        Select all
      </label>
      <label v-for="file in files" :key="file" class="row nested">
        <Checkbox.Root
          :aria-label="file"
          class="checkbox"
          :checked="selected.includes(file)"
          @checked-change="(next: boolean) => toggle(file, next)"
          v-bind="play('Root')"
        >
          <Checkbox.Indicator class="checkbox-indicator" v-bind="play('Indicator')"
            >✓</Checkbox.Indicator
          >
        </Checkbox.Root>
        {{ file }}
      </label>
    </div>
    <p class="muted">{{ selected.length }} of {{ files.length }} selected</p>
  </div>
</template>
