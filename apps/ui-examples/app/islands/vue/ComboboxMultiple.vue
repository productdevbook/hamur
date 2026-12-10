<script setup lang="ts">
import { Combobox } from '@hamur/ui-vue/combobox'
import { play } from './_play'

interface ProgrammingLanguage {
  id: string
  value: string
}

const langs: ProgrammingLanguage[] = [
  { id: 'js', value: 'JavaScript' },
  { id: 'ts', value: 'TypeScript' },
  { id: 'py', value: 'Python' },
  { id: 'java', value: 'Java' },
  { id: 'cpp', value: 'C++' },
  { id: 'cs', value: 'C#' },
  { id: 'php', value: 'PHP' },
  { id: 'ruby', value: 'Ruby' },
  { id: 'go', value: 'Go' },
  { id: 'rust', value: 'Rust' },
  { id: 'swift', value: 'Swift' },
]
</script>

<template>
  <Combobox.Root :items="langs" multiple v-bind="play('Root')">
    <div class="field">
      <label class="select-label" for="combobox-languages">Programming languages</label>
      <Combobox.InputGroup class="combobox combobox-chips-group" v-bind="play('InputGroup')">
        <Combobox.Value v-slot="value: ProgrammingLanguage[]" v-bind="play('Value')">
          <Combobox.Chips
            class="combobox-chips"
            :aria-label="value.length > 0 ? 'Selected languages' : undefined"
            v-bind="play('Chips')"
          >
            <Combobox.Chip
              v-for="language in value"
              :key="language.id"
              class="combobox-chip"
              :aria-label="language.value"
              aria-description="Press Backspace or Delete to remove"
              v-bind="play('Chip')"
            >
              {{ language.value }}
              <Combobox.ChipRemove
                class="combobox-chip-remove"
                :aria-label="`Remove ${language.value}`"
                v-bind="play('ChipRemove')"
                >×</Combobox.ChipRemove
              >
            </Combobox.Chip>
            <Combobox.Input
              id="combobox-languages"
              class="combobox-input"
              :placeholder="value.length > 0 ? '' : 'e.g. TypeScript'"
              :aria-description="
                value.length > 0
                  ? `${value.length} selected. From the start of the input, press Left Arrow to focus the selected items`
                  : undefined
              "
              v-bind="play('Input')"
            />
          </Combobox.Chips>
        </Combobox.Value>
      </Combobox.InputGroup>
    </div>
    <Combobox.Portal v-bind="play('Portal')">
      <Combobox.Positioner class="select-positioner" :side-offset="6" v-bind="play('Positioner')">
        <Combobox.Popup class="select-popup combobox-popup" v-bind="play('Popup')">
          <Combobox.Empty class="combobox-empty" v-bind="play('Empty')"
            >No languages found.</Combobox.Empty
          >
          <Combobox.List class="select-list" v-bind="play('List')">
            <Combobox.Collection v-slot="language: ProgrammingLanguage" v-bind="play('Collection')">
              <Combobox.Item
                :key="language.id"
                :value="language"
                class="select-item"
                v-bind="play('Item')"
              >
                <Combobox.ItemIndicator class="select-item-indicator" v-bind="play('ItemIndicator')"
                  >✓</Combobox.ItemIndicator
                >
                <span class="select-item-text">{{ language.value }}</span>
              </Combobox.Item>
            </Combobox.Collection>
          </Combobox.List>
        </Combobox.Popup>
      </Combobox.Positioner>
    </Combobox.Portal>
  </Combobox.Root>
</template>
