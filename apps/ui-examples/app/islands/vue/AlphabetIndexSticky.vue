<script setup lang="ts">
import { AlphabetIndex } from '@hamur/ui-vue/alphabet-index'
import { play } from './_play'

const groups: Record<string, string[]> = {
  A: ['Accra', 'Amman', 'Athens'],
  B: ['Baku', 'Bergen', 'Bogota'],
  C: ['Cairo', 'Cusco', 'Cork'],
  D: ['Dakar', 'Delhi', 'Dublin'],
  E: ['Essen', 'Evora'],
  F: ['Fez', 'Florence'],
  H: ['Hanoi', 'Helsinki'],
  I: ['Izmir', 'Innsbruck'],
  K: ['Kigali', 'Kyoto'],
  L: ['Lagos', 'Lima', 'Lisbon'],
  M: ['Malmo', 'Manila', 'Montreal'],
}
const letters = [...'ABCDEFGHIJKLM']
</script>

<template>
  <AlphabetIndex.Root
    class="alphabet-index-frame alphabet-index-stuck"
    v-bind="play('Root')"
  >
    <div class="alphabet-index-scroller" role="region" aria-label="Cities" tabindex="0">
      <div class="alphabet-index-bar">Cities</div>
      <AlphabetIndex.Section
        v-for="(names, letter) in groups"
        :key="letter"
        :value="String(letter)"
        v-bind="play('Section')"
      >
        <h3 class="alphabet-index-heading">{{ letter }}</h3>
        <ul class="alphabet-index-names">
          <li v-for="name in names" :key="name">{{ name }}</li>
        </ul>
      </AlphabetIndex.Section>
    </div>
    <AlphabetIndex.List class="alphabet-index-list" v-bind="play('List')">
      <AlphabetIndex.Item
        v-for="letter in letters"
        :key="letter"
        class="alphabet-index-item"
        :value="letter"
        :disabled="!groups[letter]"
        v-bind="play('Item')"
      >
        {{ letter }}
      </AlphabetIndex.Item>
    </AlphabetIndex.List>
    <AlphabetIndex.Bubble class="alphabet-index-bubble" v-bind="play('Bubble')" />
  </AlphabetIndex.Root>
</template>
