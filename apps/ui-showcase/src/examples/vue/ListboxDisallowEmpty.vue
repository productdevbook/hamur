<script setup lang="ts">
import { ref } from 'vue'
import { Listbox } from '@hamur/ui-vue/listbox'
import { play } from '../play'

const channels = [
  { value: 'email', label: 'Email' },
  { value: 'sms', label: 'SMS' },
  { value: 'push', label: 'Push' },
]
const value = ref<string[]>(['email'])
</script>

<template>
  <div class="field">
    <div id="listbox-notify-label" class="listbox-label">Notify me by</div>
    <Listbox.Root
      class="listbox"
      multiple
      disallow-empty-selection
      :value="value"
      aria-labelledby="listbox-notify-label"
      @value-change="(next: string[]) => (value = next)"
      v-bind="play('Root')"
    >
      <Listbox.Item
        v-for="channel in channels"
        :key="channel.value"
        :value="channel.value"
        class="listbox-item"
        v-bind="play('Item')"
      >
        <Listbox.ItemIndicator class="listbox-item-indicator" v-bind="play('ItemIndicator')"
          >✓</Listbox.ItemIndicator
        >
        <Listbox.ItemText class="listbox-item-text" v-bind="play('ItemText')">{{
          channel.label
        }}</Listbox.ItemText>
      </Listbox.Item>
    </Listbox.Root>
    <p class="muted">Selected: {{ value.join(', ') }}</p>
  </div>
</template>
