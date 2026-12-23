<script setup lang="ts">
import { computed, ref } from 'vue'
import { Collapsible } from '@hamur/ui-vue/collapsible'
import { TableOfContents } from '@hamur/ui-vue/table-of-contents'
import { play } from './_play'

const SECTIONS = [
  {
    id: 'toc-compact-starter',
    title: 'Starter',
    text: [
      'Water wakes the starter and lets the gluten form.',
      'Feed it the night before and use it at its highest.',
      'It should smell sour and a little sweet, never sharp.',
    ],
  },
  {
    id: 'toc-compact-dough',
    title: 'Dough',
    text: [
      'A wetter dough gives a lighter crumb and is harder to shape.',
      'In a warm kitchen use it cooler, so the rise does not run ahead.',
      'Flour sets how much water the dough can hold and how open the crumb gets.',
      'Start with a strong white flour and add whole grain a little at a time.',
    ],
  },
  {
    id: 'toc-compact-loaf',
    title: 'Loaf',
    text: [
      'Turn the dough out on a lightly floured table and be gentle with the gas.',
      'Fold the far side to the middle, then roll it toward you.',
      'Tension on the skin keeps the loaf tall.',
    ],
  },
  {
    id: 'toc-compact-oven',
    title: 'Oven',
    text: [
      'Heat the pot for half an hour.',
      'Bake with the lid on, then off, until the crust is deep brown.',
      'Listen: a done loaf sounds hollow.',
    ],
  },
]

const open = ref(false)
const current = ref<string | null>('toc-compact-starter')
const title = computed(() => SECTIONS.find((section) => section.id === current.value)?.title)
</script>

<template>
  <div class="toc-compact">
    <TableOfContents.Root
      class="toc-menu"
      default-value="toc-compact-starter"
      @value-change="(value: string | null) => (current = value)"
      v-bind="play('Root')"
    >
      <Collapsible.Root
        :open="open"
        @open-change="(next: boolean) => (open = next)"
        v-bind="play('Collapsible.Root')"
      >
        <Collapsible.Trigger class="button toc-trigger" v-bind="play('Collapsible.Trigger')">
          On this page: {{ title }}
        </Collapsible.Trigger>
        <Collapsible.Panel class="toc-panel" keep-mounted @click="open = false" v-bind="play('Collapsible.Panel')">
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
        </Collapsible.Panel>
      </Collapsible.Root>
    </TableOfContents.Root>
    <div class="toc-box" role="region" aria-label="One loaf" tabindex="0">
      <section v-for="section in SECTIONS" :key="section.id" class="toc-section">
        <h3 :id="section.id">{{ section.title }}</h3>
        <p v-for="text in section.text" :key="text" class="toc-text">{{ text }}</p>
      </section>
    </div>
  </div>
</template>
