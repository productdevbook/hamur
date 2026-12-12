<script setup lang="ts">
import { ref } from 'vue'
import { EmojiPicker } from '@hamur/ui-vue/emoji-picker'
import { Popover } from '@hamur/ui-vue/popover'
import { play } from './_play'

const labels: Record<string, string> = {
  'smileys-emotion': 'Smileys',
  'people-body': 'People',
  'animals-nature': 'Animals',
  'food-drink': 'Food',
  'travel-places': 'Travel',
  activities: 'Activities',
  objects: 'Objects',
  symbols: 'Symbols',
  flags: 'Flags',
  custom: 'Custom',
}

const partyParrot = {
  id: 'party-parrot',
  name: 'party parrot',
  tags: ['party', 'bird'],
  group: 'custom',
  version: 1,
  src: 'data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 22 22%22%3E%3Ccircle cx=%2211%22 cy=%2211%22 r=%2210%22 fill=%22%2322c55e%22/%3E%3C/svg%3E',
}

const loadEmoji = () =>
  import('@hamur/emoji-data/en').then(({ default: data }) => ({
    ...data,
    groups: [
      ...data.groups.map((group) => ({ ...group, label: labels[group.id] ?? group.label })),
      { id: 'custom', label: 'Custom' },
    ],
    emojis: [...data.emojis, partyParrot],
  }))

const open = ref(false)
const chosen = ref('')

function select(emoji: { emoji: string }) {
  chosen.value = emoji.emoji
  open.value = false
}
</script>

<template>
  <Popover.Root v-model:open="open" v-bind="play('Root')">
    <Popover.Trigger class="button" v-bind="play('Trigger')">{{
      chosen || 'Add a reaction'
    }}</Popover.Trigger>
    <Popover.Portal>
      <Popover.Positioner :side-offset="8">
        <Popover.Popup class="popover emoji-picker-popup" aria-label="Reaction">
          <EmojiPicker.Root
            class="emoji-picker"
            :data="loadEmoji"
            :columns="6"
            @emoji-select="select"
          >
            <EmojiPicker.Search class="emoji-picker-search" />
            <EmojiPicker.Viewport class="emoji-picker-viewport">
              <EmojiPicker.Empty class="emoji-picker-note">No emoji found</EmojiPicker.Empty>
              <EmojiPicker.List class="emoji-picker-list" v-slot="{ groups }">
                <EmojiPicker.Group
                  v-for="group in groups"
                  :key="group.id"
                  :group="group"
                  class="emoji-picker-group"
                >
                  <EmojiPicker.GroupLabel :group="group" class="emoji-picker-group-label" />
                  <EmojiPicker.Row
                    v-for="row in group.rows"
                    :key="row.index"
                    :row="row"
                    class="emoji-picker-row"
                  >
                    <EmojiPicker.Item
                      v-for="cell in row.cells"
                      :key="cell.key"
                      :cell="cell"
                      class="emoji-picker-item"
                    />
                  </EmojiPicker.Row>
                </EmojiPicker.Group>
              </EmojiPicker.List>
            </EmojiPicker.Viewport>
          </EmojiPicker.Root>
        </Popover.Popup>
      </Popover.Positioner>
    </Popover.Portal>
  </Popover.Root>
</template>
