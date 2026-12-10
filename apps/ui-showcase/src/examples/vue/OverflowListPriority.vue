<script setup lang="ts">
import { ref } from 'vue'
import { Menu } from '@hamur/ui-vue/menu'
import { OverflowList } from '@hamur/ui-vue/overflow-list'
import { play } from '../play'

const folders = [
  { name: 'Inbox', priority: 3 },
  { name: 'Starred', priority: 2 },
  { name: 'Sent', priority: 1 },
  { name: 'Drafts', priority: 1 },
  { name: 'Archive', priority: 0 },
  { name: 'Spam', priority: 0 },
  { name: 'Trash', priority: 0 },
]
const hidden = ref<string[]>([])

function changed(items: { value: string | undefined }[]) {
  hidden.value = items.map((item) => item.value ?? '')
}
</script>

<template>
  <div class="stack">
    <div class="overflow-list-frame">
      <OverflowList.Root
        class="overflow-list"
        :labels="{ indicator: '{count} more items' }"
        :on-hidden-items-change="changed"
        v-bind="play('Root')"
      >
        <OverflowList.Item
          v-for="folder in folders"
          :key="folder.name"
          :value="folder.name"
          :priority="folder.priority"
          class="overflow-list-chip"
          v-bind="play('Item')"
        >
          {{ folder.name }}
        </OverflowList.Item>
        <OverflowList.Indicator
          class="overflow-list-indicator"
          v-slot="state"
          v-bind="play('Indicator')"
        >
          <Menu.Root>
            <Menu.Trigger class="button" :aria-label="state.label"
              >{{ state.hiddenCount }} more</Menu.Trigger
            >
            <Menu.Portal>
              <Menu.Positioner :side-offset="6">
                <Menu.Popup class="menu">
                  <OverflowList.HiddenItems v-slot="entry">
                    <Menu.Item class="menu-item">{{ entry.value }}</Menu.Item>
                  </OverflowList.HiddenItems>
                </Menu.Popup>
              </Menu.Positioner>
            </Menu.Portal>
          </Menu.Root>
        </OverflowList.Indicator>
      </OverflowList.Root>
    </div>
    <p class="muted">
      {{ hidden.length ? `Hidden: ${hidden.join(', ')}` : 'Nothing hidden' }}. Lower priorities hide
      first.
    </p>
  </div>
</template>
