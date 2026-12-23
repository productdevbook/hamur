<script setup lang="ts">
import { TableOfContents } from '@hamur/ui-vue/table-of-contents'
import { play } from './_play'

const SECTIONS = [
  {
    id: 'toc-box-mixing',
    title: 'Mixing',
    text: [
      'Bring flour, water and starter together until no dry patch is left.',
      'Take the time it needs: the clock is only a guide, and the dough tells you more than it does.',
    ],
  },
  {
    id: 'toc-box-resting',
    title: 'Resting',
    text: [
      'Cover the bowl and leave it alone, so the flour drinks the water.',
      'Take the time it needs: the clock is only a guide, and the dough tells you more than it does.',
    ],
  },
  {
    id: 'toc-box-salting',
    title: 'Salting',
    text: [
      'Work the salt in with wet hands once the dough has rested.',
      'Take the time it needs: the clock is only a guide, and the dough tells you more than it does.',
    ],
  },
  {
    id: 'toc-box-folding',
    title: 'Folding',
    text: [
      'Stretch one side up and fold it over, then turn the bowl and repeat.',
      'Take the time it needs: the clock is only a guide, and the dough tells you more than it does.',
    ],
  },
  {
    id: 'toc-box-rising',
    title: 'Rising',
    text: [
      'Wait until the dough is half again as large and trembles when shaken.',
      'Take the time it needs: the clock is only a guide, and the dough tells you more than it does.',
    ],
  },
  {
    id: 'toc-box-dividing',
    title: 'Dividing',
    text: [
      'Cut the dough in two and round each piece loosely.',
      'Take the time it needs: the clock is only a guide, and the dough tells you more than it does.',
    ],
  },
  {
    id: 'toc-box-proofing',
    title: 'Proofing',
    text: [
      'Let the shaped loaves rise in the cold overnight.',
      'Take the time it needs: the clock is only a guide, and the dough tells you more than it does.',
    ],
  },
  {
    id: 'toc-box-scoring',
    title: 'Scoring',
    text: [
      'Cut once, quickly, so the loaf opens where you want it to.',
      'Take the time it needs: the clock is only a guide, and the dough tells you more than it does.',
    ],
  },
  {
    id: 'toc-box-cooling',
    title: 'Cooling',
    text: [
      'Leave the bread on a rack for an hour before slicing.',
      'Take the time it needs: the clock is only a guide, and the dough tells you more than it does.',
    ],
  },
]
</script>

<template>
  <div class="toc-split">
    <TableOfContents.Root
      class="toc toc-scrolling"
      default-value="toc-box-mixing"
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
    <div class="toc-box" role="region" aria-label="Bread, step by step" tabindex="0">
      <section v-for="section in SECTIONS" :key="section.id" class="toc-section">
        <h3 :id="section.id">{{ section.title }}</h3>
        <p v-for="text in section.text" :key="text" class="toc-text">{{ text }}</p>
      </section>
    </div>
  </div>
</template>
