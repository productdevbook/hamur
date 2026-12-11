<script setup lang="ts">
import { MentionInput } from '@hamur/ui-vue/mention-input'
import { play } from './_play'

interface Person {
  label: string
  handle: string
}

const people: Person[] = [
  { label: 'Alice Johnson', handle: 'alice' },
  { label: 'Ben Okafor', handle: 'ben' },
  { label: 'Chloé Martin', handle: 'chloe' },
  { label: 'Dmitri Ivanov', handle: 'dmitri' },
  { label: 'Emma Larsen', handle: 'emma' },
  { label: 'Farah Haddad', handle: 'farah' },
]

const insertText = (person: Person, trigger: string) => `${trigger}${person.handle}`
</script>

<template>
  <MentionInput.Root :items="people" :item-to-insert-text="insertText" v-bind="play('Root')">
    <label class="field">
      <span class="select-label">Comment</span>
      <MentionInput.Input
        class="textarea mention-input"
        placeholder="Type @ to mention a teammate"
        v-bind="play('Input')"
      />
    </label>
    <MentionInput.Portal v-bind="play('Portal')">
      <MentionInput.Positioner
        class="select-positioner"
        :side-offset="6"
        v-bind="play('Positioner')"
      >
        <MentionInput.Popup class="select-popup mention-input-popup" v-bind="play('Popup')">
          <MentionInput.Empty class="combobox-empty" v-bind="play('Empty')"
            >No teammates found.</MentionInput.Empty
          >
          <MentionInput.List aria-label="Teammates" class="select-list" v-bind="play('List')">
            <MentionInput.Collection v-slot="person: Person" v-bind="play('Collection')">
              <MentionInput.Item
                :key="person.handle"
                :value="person"
                class="select-item mention-input-item"
                v-bind="play('Item')"
              >
                {{ person.label }}
                <span class="mention-input-handle">@{{ person.handle }}</span>
              </MentionInput.Item>
            </MentionInput.Collection>
          </MentionInput.List>
        </MentionInput.Popup>
      </MentionInput.Positioner>
    </MentionInput.Portal>
  </MentionInput.Root>
</template>
