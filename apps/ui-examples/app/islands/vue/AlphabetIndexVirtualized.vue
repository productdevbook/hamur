<script setup lang="ts">
import { AlphabetIndex } from '@hamur/ui-vue/alphabet-index'
import { Virtualizer } from '@hamur/ui-vue/virtualizer'
import { play } from './_play'

const firstNames = ['Alex', 'Kim', 'Noor', 'Robin', 'Sam']
const groups = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'].map((letter) => ({
  letter,
  items: Array.from({ length: 40 }, (_, index) => `${letter}. ${firstNames[index % 5]} ${index + 1}`),
}))

const getGroupKey = (group: unknown) => (group as (typeof groups)[number]).letter
</script>

<template>
  <AlphabetIndex.Root class="alphabet-index-frame" v-bind="play('Root')">
    <Virtualizer
      class="alphabet-index-scroller"
      style="height: 498px"
      role="region"
      aria-label="1,040 contacts"
      tabindex="0"
      :items="groups"
      :item-height="36"
      :estimated-group-header-height="32"
      :get-group-key="getGroupKey"
    >
      <template #groupHeader="{ group, props }">
        <h3 v-bind="props" class="alphabet-index-heading">{{ group.items[0][0] }}</h3>
      </template>
      <template #default="{ item, props }">
        <div v-bind="props" class="alphabet-index-row">{{ item }}</div>
      </template>
    </Virtualizer>
    <AlphabetIndex.List class="alphabet-index-list" v-bind="play('List')">
      <AlphabetIndex.Item
        v-for="group in groups"
        :key="group.letter"
        class="alphabet-index-item"
        :value="group.letter"
        v-bind="play('Item')"
      >
        {{ group.letter }}
      </AlphabetIndex.Item>
    </AlphabetIndex.List>
    <AlphabetIndex.Bubble class="alphabet-index-bubble" v-bind="play('Bubble')" />
  </AlphabetIndex.Root>
</template>
