<script setup lang="ts">
import { ref } from 'vue'
import { addRecent } from '@hamur/ui-core'
import { EmojiPicker } from '@hamur/ui-vue/emoji-picker'
import { emojiData } from '../../assets/emoji-picker-data'
import { play } from '../play'

const categories = [
  ['smileys', 'Smileys'],
  ['people', 'People'],
  ['food', 'Food'],
  ['flags', 'Flags'],
  ['custom', 'Custom'],
]
const tones = ['none', 'light', 'medium-light', 'medium', 'medium-dark', 'dark'] as const
const recent = ref<string[]>([])
const last = ref('none')

function select(emoji: { name: string; value: string }) {
  last.value = emoji.name
  recent.value = addRecent(recent.value, emoji.value, 16)
}
</script>

<template>
  <div class="stack">
    <EmojiPicker.Root
      class="emoji-picker"
      :data="emojiData"
      :recent="recent"
      @emoji-select="select"
      v-bind="play('Root')"
    >
      <div class="emoji-picker-bar">
        <EmojiPicker.Search class="emoji-picker-search" v-bind="play('Search')" />
        <EmojiPicker.SearchClear class="emoji-picker-clear" v-bind="play('SearchClear')"
          >Clear</EmojiPicker.SearchClear
        >
      </div>
      <EmojiPicker.Categories class="emoji-picker-categories" v-bind="play('Categories')">
        <EmojiPicker.Category
          v-for="[value, label] in categories"
          :key="value"
          :value="value"
          class="emoji-picker-category"
          v-bind="play('Category')"
          >{{ label }}</EmojiPicker.Category
        >
      </EmojiPicker.Categories>
      <EmojiPicker.Viewport class="emoji-picker-viewport" v-bind="play('Viewport')">
        <EmojiPicker.Loading class="emoji-picker-note" v-bind="play('Loading')"
          >Loading emoji</EmojiPicker.Loading
        >
        <EmojiPicker.Error class="emoji-picker-note" v-bind="play('Error')"
          >Emoji could not be loaded</EmojiPicker.Error
        >
        <EmojiPicker.Empty class="emoji-picker-note" v-bind="play('Empty')"
          >No emoji found</EmojiPicker.Empty
        >
        <EmojiPicker.List class="emoji-picker-list" v-bind="play('List')" v-slot="{ groups }">
          <EmojiPicker.Group
            v-for="group in groups"
            :key="group.id"
            :group="group"
            class="emoji-picker-group"
            v-bind="play('Group')"
          >
            <EmojiPicker.GroupLabel
              :group="group"
              class="emoji-picker-group-label"
              v-bind="play('GroupLabel')"
            />
            <EmojiPicker.Row
              v-for="row in group.rows"
              :key="row.index"
              :row="row"
              class="emoji-picker-row"
              v-bind="play('Row')"
            >
              <EmojiPicker.Item
                v-for="cell in row.cells"
                :key="cell.key"
                :cell="cell"
                class="emoji-picker-item"
                v-bind="play('Item')"
              />
            </EmojiPicker.Row>
          </EmojiPicker.Group>
        </EmojiPicker.List>
      </EmojiPicker.Viewport>
      <div class="emoji-picker-footer">
        <EmojiPicker.ActiveEmoji class="emoji-picker-active" v-bind="play('ActiveEmoji')" />
        <EmojiPicker.SkinTone class="emoji-picker-tones" v-bind="play('SkinTone')">
          <EmojiPicker.SkinToneItem
            v-for="value in tones"
            :key="value"
            :value="value"
            class="emoji-picker-tone"
            v-bind="play('SkinToneItem')"
          />
        </EmojiPicker.SkinTone>
      </div>
    </EmojiPicker.Root>
    <p class="muted">
      Last emoji: <span id="emoji-picker-last">{{ last }}</span>
    </p>
  </div>
</template>
