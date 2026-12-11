<script setup lang="ts">
import { Select } from '@hamur/ui-vue/select'
import { play } from './_play'

const languages = {
  javascript: 'JavaScript',
  typescript: 'TypeScript',
  python: 'Python',
  java: 'Java',
  csharp: 'C#',
  php: 'PHP',
  cpp: 'C++',
  rust: 'Rust',
  go: 'Go',
  swift: 'Swift',
}

type Language = keyof typeof languages

const values = Object.keys(languages) as Language[]

function renderValue(value: Language[]) {
  if (value.length === 0) {
    return 'Select languages'
  }
  const firstLanguage = languages[value[0]]
  const additionalLanguages = value.length > 1 ? ` (+${value.length - 1} more)` : ''
  return firstLanguage + additionalLanguages
}
</script>

<template>
  <Select.Root multiple :default-value="['javascript', 'typescript']" v-bind="play('Root')">
    <div class="field">
      <Select.Label class="select-label" v-bind="play('Label')">Languages</Select.Label>
      <Select.Trigger class="select" v-bind="play('Trigger')">
        <Select.Value v-slot="value" class="select-value" v-bind="play('Value')">{{
          renderValue(value)
        }}</Select.Value>
        <Select.Icon class="select-icon" v-bind="play('Icon')" />
      </Select.Trigger>
    </div>
    <Select.Portal v-bind="play('Portal')">
      <Select.Positioner
        class="select-positioner"
        :side-offset="6"
        :align-item-with-trigger="false"
        v-bind="play('Positioner')"
      >
        <Select.Popup class="select-popup select-list" v-bind="play('Popup')">
          <Select.Item
            v-for="value in values"
            :key="value"
            :value="value"
            class="select-item"
            v-bind="play('Item')"
          >
            <Select.ItemIndicator class="select-item-indicator" v-bind="play('ItemIndicator')"
              >✓</Select.ItemIndicator
            >
            <Select.ItemText class="select-item-text" v-bind="play('ItemText')">{{
              languages[value]
            }}</Select.ItemText>
          </Select.Item>
        </Select.Popup>
      </Select.Positioner>
    </Select.Portal>
  </Select.Root>
</template>
