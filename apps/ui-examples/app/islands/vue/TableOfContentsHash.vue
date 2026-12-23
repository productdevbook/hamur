<script setup lang="ts">
import { onBeforeUnmount, ref } from 'vue'
import { TableOfContents } from '@hamur/ui-vue/table-of-contents'
import { play } from './_play'

const SECTIONS = [
  {
    id: 'toc-hash-before',
    title: 'Before you start',
    text: [
      'Flour sets how much water the dough can hold and how open the crumb gets.',
      'Start with a strong white flour and add whole grain a little at a time.',
      'Weigh it: a cup of flour changes with the way it was filled.',
    ],
  },
  {
    id: 'toc-hash-method',
    title: 'Method',
    text: [
      'Turn the dough out on a lightly floured table and be gentle with the gas.',
      'Fold the far side to the middle, then roll it toward you.',
      'Tension on the skin keeps the loaf tall.',
      'Water wakes the starter and lets the gluten form.',
      'A wetter dough gives a lighter crumb and is harder to shape.',
      'In a warm kitchen use it cooler, so the rise does not run ahead.',
    ],
  },
  {
    id: 'toc-hash-troubles',
    title: 'Troubles',
    text: [
      'Flour with more protein builds a tighter net of gluten and takes more water.',
      'Soft wheat makes a tender loaf that spreads in the oven.',
      'Rye has little of it, so a rye dough stays sticky by nature.',
    ],
  },
  {
    id: 'toc-hash-keeping',
    title: 'Keeping',
    text: [
      'Keep flour dry, closed and out of the sun.',
      'Whole grain flour turns sooner, because the germ holds oil.',
      'A cold cupboard is enough for a month of baking.',
    ],
  },
]

const current = ref<string | null>('toc-hash-before')
let timer: ReturnType<typeof setTimeout> | undefined
onBeforeUnmount(() => clearTimeout(timer))

function write(value: string | null, details: { reason: string }) {
  current.value = value
  clearTimeout(timer)
  if (value === null || details.reason !== 'scroll') return
  timer = setTimeout(() => {
    history.replaceState(history.state, '', `${location.pathname}${location.search}#${value}`)
  }, 300)
}
</script>

<template>
  <div class="toc-compact">
    <div class="toc-split">
      <TableOfContents.Root
        class="toc"
        default-value="toc-hash-before"
        @value-change="write"
        v-bind="play('Root')"
      >
        <TableOfContents.List class="toc-list" v-bind="play('List')">
          <TableOfContents.Item
            v-for="section in SECTIONS"
            :key="section.id"
            class="toc-item"
            v-bind="play('Item')"
          >
            <TableOfContents.Link class="toc-link" :href="`#${section.id}`" v-bind="play('Link')">
              {{ section.title }}
            </TableOfContents.Link>
          </TableOfContents.Item>
        </TableOfContents.List>
      </TableOfContents.Root>
      <div class="toc-box" role="region" aria-label="A recipe" tabindex="0">
        <section v-for="section in SECTIONS" :key="section.id" class="toc-section">
          <h3 :id="section.id">{{ section.title }}</h3>
          <p v-for="text in section.text" :key="text" class="toc-text">{{ text }}</p>
        </section>
      </div>
    </div>
    <p class="muted">
      Current fragment: <code>#{{ current }}</code>
    </p>
  </div>
</template>
