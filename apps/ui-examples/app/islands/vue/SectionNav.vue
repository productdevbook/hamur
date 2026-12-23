<script setup lang="ts">
import { ref } from 'vue'
import { SectionNav } from '@hamur/ui-vue/section-nav'
import { play } from './_play'

const sections = [
  { id: 'source', label: 'Code', count: 0 },
  { id: 'issues', label: 'Issues', count: 12 },
  { id: 'pulls', label: 'Pull requests', count: 3 },
  { id: 'settings', label: 'Settings', count: 0 },
]
const active = ref('source')

const label = (id: string | undefined) => sections.find((section) => section.id === id)?.label

function choose(event: MouseEvent, id: string) {
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
  event.preventDefault()
  active.value = id
}
</script>

<template>
  <div class="stack section-nav-frame">
    <SectionNav.Root class="section-nav" aria-label="Repository" v-bind="play('Root')">
      <SectionNav.List class="section-nav-list" v-bind="play('List')">
        <SectionNav.Item
          v-for="section in sections"
          :key="section.id"
          class="section-nav-item"
          v-bind="play('Item')"
        >
          <SectionNav.Link
            class="section-nav-link"
            :href="`#${section.id}`"
            :active="section.id === active"
            @click="choose($event, section.id)"
            v-bind="play('Link')"
          >
            {{ section.label }}
            <span v-if="section.count > 0" class="section-nav-count"
              >{{ section.count }}<span class="section-nav-sr"> open</span></span
            >
          </SectionNav.Link>
        </SectionNav.Item>
        <SectionNav.Indicator
          class="section-nav-indicator"
          render-before-hydration
          v-bind="play('Indicator')"
        />
      </SectionNav.List>
    </SectionNav.Root>
    <p class="muted">Showing: {{ label(active) }}</p>
  </div>
</template>
