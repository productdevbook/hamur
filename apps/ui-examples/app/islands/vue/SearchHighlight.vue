<script setup lang="ts">
import { ref } from 'vue'
import { SearchField } from '@hamur/ui-vue/search-field'
import { SearchHighlight } from '@hamur/ui-vue/search-highlight'

const sections = [
  {
    title: 'Opening',
    text: [
      'Unlock the side door and light the oven first; it needs forty minutes to reach baking heat.',
      'Take the dough out of the cold room and let it rest on the bench, covered.',
    ],
  },
  {
    title: 'Counter',
    text: [
      'Count the float before the door opens and write the sum in the day book.',
      'Set out the bread baskets, the paper bags and the card reader.',
    ],
  },
  {
    title: 'Deliveries',
    text: [
      'Flour arrives on Tuesdays. Check each sack for tears before you sign.',
      'Put the newest sack at the back of the store, so the oldest is used first.',
    ],
  },
  {
    title: 'Closing',
    text: [
      'Turn off the oven, brush out the deck and leave its door ajar.',
      'Feed the starter, date the jar and return it to the cold room.',
    ],
  },
]
const matchCase = ref(false)
</script>

<template>
  <SearchHighlight.Root class="find-box" :case-sensitive="matchCase">
    <div class="find-bar">
      <SearchHighlight.Search class="find-field">
        <SearchField.Input
          class="input find-input"
          aria-label="Find in the handbook"
          placeholder="Find, for example oven"
        />
        <SearchField.Clear class="find-clear">×</SearchField.Clear>
      </SearchHighlight.Search>
      <SearchHighlight.Count class="find-count" />
      <SearchHighlight.Previous class="button find-step">↑</SearchHighlight.Previous>
      <SearchHighlight.Next class="button find-step">↓</SearchHighlight.Next>
    </div>
    <button
      type="button"
      class="button find-option"
      :aria-pressed="matchCase"
      @click="matchCase = !matchCase"
    >
      Match case
    </button>
    <SearchHighlight.Content class="find-document" role="region" aria-label="Handbook" tabindex="0">
      <section v-for="section in sections" :key="section.title">
        <h3>{{ section.title }}</h3>
        <p v-for="paragraph in section.text" :key="paragraph">{{ paragraph }}</p>
      </section>
    </SearchHighlight.Content>
  </SearchHighlight.Root>
</template>
