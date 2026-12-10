<script setup lang="ts">
import { ref } from 'vue'
import { Listbox } from '@hamur/ui-vue/listbox'
import { Virtualizer } from '@hamur/ui-vue/virtualizer'

const words = ['Amber', 'Cedar', 'Fern', 'Jade', 'Moss', 'Pearl', 'Sage', 'Zinc']
const options = Array.from(
  { length: 5000 },
  (_, index) =>
    `${words[Math.floor((index * words.length) / 5000)]} ${String(index + 1).padStart(4, '0')}`,
)
const value = ref<string | null>(null)
</script>

<template>
  <div class="field">
    <div id="virtualizer-listbox-label" class="listbox-label">5,000 colors</div>
    <Listbox.Root
      class="listbox virtualizer-listbox"
      aria-labelledby="virtualizer-listbox-label"
      :items="options"
      :value="value"
      @value-change="value = $event"
    >
      <Virtualizer class="virtualizer-listbox-scroller" style="height: 260px" :item-height="32">
        <template #default="{ item }">
          <Listbox.Item :value="item" class="listbox-item">
            <Listbox.ItemIndicator class="listbox-item-indicator">✓</Listbox.ItemIndicator>
            <Listbox.ItemText class="listbox-item-text">{{ item }}</Listbox.ItemText>
          </Listbox.Item>
        </template>
      </Virtualizer>
    </Listbox.Root>
    <p class="muted">Selected: {{ value ?? 'none' }}</p>
  </div>
</template>
