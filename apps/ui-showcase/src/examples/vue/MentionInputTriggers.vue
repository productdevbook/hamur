<script setup lang="ts">
import { ref } from 'vue'
import { MentionInput, type MentionInputQuery } from '@hamur/ui-vue/mention-input'
import { play } from '../play'

const people = ['Alice', 'Ben', 'Chloé', 'Dmitri', 'Emma', 'Farah']
const channels = ['general', 'design', 'engineering', 'releases', 'random']
const triggers = ['@', '#']

const trigger = ref('@')
const onQueryChange = (query: MentionInputQuery | null) => {
  if (query) trigger.value = query.trigger
}
</script>

<template>
  <MentionInput.Root
    :trigger="triggers"
    :items="trigger === '#' ? channels : people"
    v-bind="play('Root')"
    @query-change="onQueryChange"
  >
    <label class="field">
      <span class="select-label">Message</span>
      <MentionInput.Input
        class="textarea mention-input"
        placeholder="Type @ for people, # for channels"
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
            >No matches.</MentionInput.Empty
          >
          <MentionInput.List
            :aria-label="trigger === '#' ? 'Channels' : 'People'"
            class="select-list"
            v-bind="play('List')"
          >
            <MentionInput.Collection v-slot="item: string" v-bind="play('Collection')">
              <MentionInput.Item
                :key="item"
                :value="item"
                class="select-item plain"
                v-bind="play('Item')"
              >
                {{ trigger === '#' ? `#${item}` : item }}
              </MentionInput.Item>
            </MentionInput.Collection>
          </MentionInput.List>
        </MentionInput.Popup>
      </MentionInput.Positioner>
    </MentionInput.Portal>
  </MentionInput.Root>
</template>
