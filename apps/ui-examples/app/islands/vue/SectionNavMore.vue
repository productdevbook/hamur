<script setup lang="ts">
import { h, ref } from 'vue'
import { OverflowList } from '@hamur/ui-vue/overflow-list'
import { Popover } from '@hamur/ui-vue/popover'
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
const active = ref('source')
const open = ref(false)
const list = (props: Record<string, unknown>) => h(SectionNav.List, props)
const item = (props: Record<string, unknown>) => h(SectionNav.Item, props)
const li = (props: Record<string, unknown>) => h('li', props)

const label = (id: string | undefined) => sections.find((section) => section.id === id)?.label

function choose(event: MouseEvent, id: string) {
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
  event.preventDefault()
  active.value = id
}
</script>

<template>
  <div class="stack">
    <div class="section-nav-frame section-nav-frame-resize">
      <SectionNav.Root class="section-nav" aria-label="Repository" v-bind="play('Root')">
        <OverflowList.Root class="section-nav-list section-nav-list-more" :render="list">
          <OverflowList.Item
            v-for="section in sections"
            :key="section.id"
            :value="section.id"
            :pinned="section.id === active"
            class="section-nav-item"
            :render="item"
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
          </OverflowList.Item>
          <OverflowList.Indicator class="section-nav-more" :render="li" v-slot="state">
            <Popover.Root v-model:open="open">
              <Popover.Trigger class="section-nav-more-button" :aria-label="state.label">
                More
              </Popover.Trigger>
              <Popover.Portal>
                <Popover.Positioner :side-offset="6" align="end">
                  <Popover.Popup class="section-nav-popover" aria-label="More sections">
                    <ul class="section-nav-more-list">
                      <OverflowList.HiddenItems v-slot="entry">
                        <li>
                          <a
                            class="section-nav-more-link"
                            :href="`#${entry.value}`"
                            @click="(choose($event, entry.value ?? ''), (open = false))"
                          >
                            {{ label(entry.value) }}
                          </a>
                        </li>
                      </OverflowList.HiddenItems>
                    </ul>
                  </Popover.Popup>
                </Popover.Positioner>
              </Popover.Portal>
            </Popover.Root>
          </OverflowList.Indicator>
          <SectionNav.Indicator class="section-nav-indicator" v-bind="play('Indicator')" />
        </OverflowList.Root>
      </SectionNav.Root>
    </div>
    <p class="muted">Showing: {{ label(active) }}</p>
  </div>
</template>
