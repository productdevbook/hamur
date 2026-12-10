<script setup lang="ts">
import { ref } from 'vue'
import { Menu } from '@hamur/ui-vue/menu'
import { OverflowList } from '@hamur/ui-vue/overflow-list'
import { play } from '../play'

const photos = ['Beach', 'Forest', 'Harbor', 'Market', 'Station', 'Summit', 'Bridge']
const max = ref(3)
</script>

<template>
  <div class="stack">
    <div class="overflow-list-frame overflow-list-wide">
      <OverflowList.Root
        class="overflow-list"
        :labels="{ indicator: '{count} more items' }"
        :max-visible-items="max"
        v-bind="play('Root')"
      >
        <OverflowList.Item
          v-for="photo in photos"
          :key="photo"
          :value="photo"
          class="overflow-list-chip"
          v-bind="play('Item')"
        >
          {{ photo }}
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
    <div class="overflow-list-controls">
      <button type="button" class="button" :disabled="max <= 1" @click="max -= 1">
        Show fewer
      </button>
      <button type="button" class="button" :disabled="max >= photos.length" @click="max += 1">
        Show more
      </button>
    </div>
    <p class="muted">Showing at most {{ max }} of 7 photos.</p>
  </div>
</template>
