<script setup lang="ts">
import { AlphabetIndex } from '@hamur/ui-vue/alphabet-index'
import { play } from './_play'

const groups: Record<string, string[]> = {
  Α: ['Αθηνά', 'Αλέξανδρος'],
  Β: ['Βασίλης', 'Βέρα'],
  Γ: ['Γιώργος', 'Γεωργία'],
  Δ: ['Δήμητρα', 'Διονύσης'],
  Ε: ['Ελένη', 'Ευγενία'],
  Ζ: ['Ζωή'],
  Η: ['Ηλίας', 'Ηρώ'],
  Θ: ['Θανάσης', 'Θεοδώρα'],
  Ι: ['Ιωάννα'],
  Κ: ['Κώστας', 'Κατερίνα'],
  Λ: ['Λευτέρης'],
  Μ: ['Μαρία', 'Μιχάλης'],
  Ν: ['Νίκος'],
  Π: ['Παύλος', 'Πηνελόπη'],
  Σ: ['Σοφία', 'Στέλιος'],
  Τ: ['Τάσος'],
  Φ: ['Φωτεινή'],
  Χ: ['Χριστίνα', 'Χρήστος'],
}
const letters = [...'ΑΒΓΔΕΖΗΘΙΚΛΜΝΞΟΠΡΣΤΥΦΧΨΩ']
</script>

<template>
  <AlphabetIndex.Root
    class="alphabet-index-frame"
    lang="el"
    :labels="{ list: 'Αλφαβητικό ευρετήριο' }"
    v-bind="play('Root')"
  >
    <div class="alphabet-index-scroller" role="region" aria-label="Επαφές" tabindex="0">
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
