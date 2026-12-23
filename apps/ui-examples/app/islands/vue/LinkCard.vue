<script setup lang="ts">
import { h, ref } from 'vue'
import { LinkCard } from '@hamur/ui-vue/link-card'
import { play } from './_play'

const CARDS = [
  {
    id: 'tides',
    title: 'Reading a tide table',
    text: 'Heights are measured from chart datum, so a low figure can still leave water over the bar.',
    author: 'Nermin Aydın',
    reads: [3, 5, 4, 7, 9],
  },
  {
    id: 'sourdough',
    title: 'A starter that survives a holiday',
    text: 'Feed it, chill it and leave it alone: ten days in the fridge do it no harm.',
    author: 'Jonas Weber',
    reads: [2, 2, 4, 5, 6],
  },
]

const item = h('li')
const saved = ref<string[]>([])

function toggle(id: string) {
  saved.value = saved.value.includes(id)
    ? saved.value.filter((other) => other !== id)
    : [...saved.value, id]
}
</script>

<template>
  <ul class="link-card-list">
    <LinkCard.Root
      v-for="card in CARDS"
      :key="card.id"
      class="link-card"
      :render="item"
      v-bind="play('Root')"
    >
      <span class="link-card-media" aria-hidden="true" />
      <h3 class="link-card-title">
        <LinkCard.Link class="link-card-link" :href="`#${card.id}`" v-bind="play('Link')">
          {{ card.title }}
        </LinkCard.Link>
      </h3>
      <p class="link-card-text">{{ card.text }}</p>
      <div
        class="link-card-chart"
        role="img"
        aria-label="Reads this week, rising"
        @click.prevent
        @auxclick.prevent
      >
        <span v-for="(value, day) in card.reads" :key="day" :style="{ height: `${value * 10}%` }" />
      </div>
      <div class="link-card-actions">
        <a class="link-card-author" :href="`#${card.id}-author`">{{ card.author }}</a>
        <button
          type="button"
          class="button"
          :aria-pressed="saved.includes(card.id)"
          @click="toggle(card.id)"
        >
          Save
        </button>
      </div>
    </LinkCard.Root>
  </ul>
</template>
