<script setup lang="ts">
import { ref } from 'vue'
import { TokenField } from '@hamur/ui-vue/token-field'
import { play } from './_play'

interface Entry {
  label: string
  handle: string
}

const people: Entry[] = [
  { label: 'Alice Johnson', handle: 'alice' },
  { label: 'Ben Okafor', handle: 'ben' },
  { label: 'Chloé Martin', handle: 'chloe' },
  { label: 'Dmitri Ivanov', handle: 'dmitri' },
  { label: 'Emma Larsen', handle: 'emma' },
]

const commands: Entry[] = [
  { label: 'Summarize', handle: 'summarize' },
  { label: 'Translate', handle: 'translate' },
  { label: 'Explain', handle: 'explain' },
]

const triggers = ['@', { char: '/', startOfLine: true }]

const toToken = (entry: Entry, trigger: string) => ({
  text: `${trigger}${entry.handle}`,
  kind: trigger === '/' ? 'command' : 'person',
  value: entry.handle,
})

const trigger = ref('@')
const onQueryChange = (query: { trigger: string } | null) => {
  if (query) trigger.value = query.trigger
}
</script>

<template>
  <TokenField.Root
    placeholder="Ask something, @ a teammate, or start a line with /"
    multiline
    :trigger="triggers"
    :items="trigger === '/' ? commands : people"
    :item-to-token="toToken"
    v-bind="play('Root')"
    @query-change="onQueryChange"
  >
    <div class="field">
      <span class="select-label">Prompt</span>
      <TokenField.Input
        class="token-field"
        aria-label="Prompt"
        v-bind="play('Input')"
      />
    </div>
    <TokenField.Portal v-bind="play('Portal')">
      <TokenField.Positioner
        class="select-positioner"
        :side-offset="6"
        v-bind="play('Positioner')"
      >
        <TokenField.Popup class="select-popup token-field-popup" v-bind="play('Popup')">
          <TokenField.Empty class="combobox-empty" v-bind="play('Empty')"
            >No matches.</TokenField.Empty
          >
          <TokenField.List
            :aria-label="trigger === '/' ? 'Commands' : 'Teammates'"
            class="select-list"
            v-bind="play('List')"
          >
            <TokenField.Collection v-slot="entry: Entry" v-bind="play('Collection')">
              <TokenField.Item
                :key="entry.handle"
                :value="entry"
                class="select-item plain"
                v-bind="play('Item')"
              >
                {{ entry.label }}
              </TokenField.Item>
            </TokenField.Collection>
          </TokenField.List>
        </TokenField.Popup>
      </TokenField.Positioner>
    </TokenField.Portal>
  </TokenField.Root>
</template>
