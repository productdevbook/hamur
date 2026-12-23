<script setup lang="ts">
import { AlphabetIndex } from '@hamur/ui-vue/alphabet-index'
import { play } from './_play'

const groups: Record<string, string[]> = {
  A: ['Ada Archer', 'Alan Ames', 'Amara Aziz'],
  B: ['Barbara Bell', 'Bo Berg'],
  C: ['Carol Chen', 'Cem Can', 'Cora Cole'],
  D: ['Dana Diaz', 'Dilan Demir'],
  E: ['Edsger Ek', 'Elif Er'],
  F: ['Femi Falade', 'Freya Frost'],
  G: ['Grace Gray', 'Guido Gale'],
  H: ['Hana Haas', 'Hugo Holm'],
  J: ['Joan Jay', 'Jun Jimenez'],
  K: ['Katherine Kaya', 'Ken Kato', 'Kim Krol'],
  L: ['Lin Lopez', 'Lucia Lund'],
  M: ['Margaret Moss', 'Mina Mori'],
  N: ['Nadia Noor', 'Niklaus Nash'],
  O: ['Omar Ozturk'],
  P: ['Priya Patel', 'Pedro Paz'],
  R: ['Radia Rahman', 'Rosa Ruiz'],
  S: ['Sam Sato', 'Sophie Sand', 'Sven Strom'],
  T: ['Tara Tan', 'Tim Torres'],
  V: ['Vera Voss'],
  Y: ['Yuki Yilmaz'],
  Z: ['Zoe Zane'],
}
const letters = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ']
</script>

<template>
  <AlphabetIndex.Root
    class="alphabet-index-frame"
    v-bind="play('Root')"
  >
    <div class="alphabet-index-scroller" role="region" aria-label="Contacts" tabindex="0">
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
