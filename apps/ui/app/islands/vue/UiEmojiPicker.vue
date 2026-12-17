<script setup lang="ts">
import {
  EmojiPicker,
  EmojiPickerActiveEmoji,
  EmojiPickerCategories,
  EmojiPickerCategory,
  EmojiPickerEmpty,
  EmojiPickerError,
  EmojiPickerGroup,
  EmojiPickerGroupLabel,
  EmojiPickerItem,
  EmojiPickerList,
  EmojiPickerLoading,
  EmojiPickerRow,
  EmojiPickerSearch,
  EmojiPickerSearchClear,
  EmojiPickerSkinTone,
  EmojiPickerSkinToneItem,
  EmojiPickerViewport,
} from '@hamur/ui/vue/emoji-picker'

const categories = [
  ['smileys-emotion', '😀'],
  ['people-body', '👋'],
  ['animals-nature', '🐻'],
  ['food-drink', '🍔'],
  ['travel-places', '✈️'],
  ['activities', '⚽'],
  ['objects', '💡'],
  ['symbols', '🔣'],
  ['flags', '🏁'],
] as const

const tones = ['none', 'light', 'medium-light', 'medium', 'medium-dark', 'dark'] as const

const loadEmoji = () => import('@hamur/emoji-data/en').then((module) => module.default)
</script>

<template>
  <EmojiPicker :data="loadEmoji">
    <div class="flex items-center gap-1">
      <EmojiPickerSearch placeholder="Search emoji" />
      <EmojiPickerSearchClear />
    </div>
    <EmojiPickerCategories>
      <EmojiPickerCategory v-for="[value, glyph] in categories" :key="value" :value="value">
        {{ glyph }}
      </EmojiPickerCategory>
    </EmojiPickerCategories>
    <EmojiPickerViewport>
      <EmojiPickerLoading>Loading emoji</EmojiPickerLoading>
      <EmojiPickerError>Emoji could not be loaded</EmojiPickerError>
      <EmojiPickerEmpty>No emoji found</EmojiPickerEmpty>
      <EmojiPickerList v-slot="{ groups }">
        <EmojiPickerGroup v-for="group in groups" :key="group.id" :group="group">
          <EmojiPickerGroupLabel :group="group" />
          <EmojiPickerRow v-for="row in group.rows" :key="row.index" :row="row">
            <EmojiPickerItem v-for="cell in row.cells" :key="cell.key" :cell="cell" />
          </EmojiPickerRow>
        </EmojiPickerGroup>
      </EmojiPickerList>
    </EmojiPickerViewport>
    <div class="flex items-center justify-between border-t pt-2">
      <EmojiPickerActiveEmoji />
      <EmojiPickerSkinTone>
        <EmojiPickerSkinToneItem v-for="tone in tones" :key="tone" :value="tone" />
      </EmojiPickerSkinTone>
    </div>
  </EmojiPicker>
</template>
