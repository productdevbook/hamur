<script setup lang="ts">
import { ref } from 'vue'
import { SectionNav } from '@hamur/ui-vue/section-nav'
import { play } from './_play'

const sections = [
  { id: 'source', label: 'Code' },
  { id: 'issues', label: 'Issues' },
  { id: 'pulls', label: 'Pull requests' },
  { id: 'runs', label: 'Actions' },
  { id: 'projects', label: 'Projects' },
  { id: 'wiki', label: 'Wiki' },
  { id: 'security', label: 'Security' },
  { id: 'settings', label: 'Settings' },
]
const active = ref('security')

const label = (id: string | undefined) => sections.find((section) => section.id === id)?.label

function choose(event: MouseEvent, id: string) {
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
  event.preventDefault()
  active.value = id
}
</script>

<template>
  <div class="stack section-nav-frame section-nav-frame-narrow">
    <SectionNav.Root class="section-nav" aria-label="Repository" v-bind="play('Root')">
      <SectionNav.List class="section-nav-list section-nav-strip" v-bind="play('List')">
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
          </SectionNav.Link>
        </SectionNav.Item>
        <SectionNav.Indicator class="section-nav-indicator" v-bind="play('Indicator')" />
      </SectionNav.List>
    </SectionNav.Root>
    <p class="muted">Showing: {{ label(active) }}</p>
  </div>
</template>
