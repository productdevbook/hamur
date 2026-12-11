<script setup lang="ts">
import { Menu } from '@hamur/ui-vue/menu'
import { OverflowList } from '@hamur/ui-vue/overflow-list'
import { play } from './_play'

const trail = ['Home', 'Docs', 'Components', 'Navigation', 'Overflow List', 'Examples']
</script>

<template>
  <div class="stack">
    <div class="overflow-list-frame">
      <nav aria-label="Breadcrumb">
        <OverflowList.Root class="overflow-list" collapse-from="start" v-bind="play('Root')">
          <template v-for="(name, index) in trail" :key="name">
            <OverflowList.Item
              :value="name"
              :pinned="index === 0 || index === trail.length - 1"
              class="overflow-list-crumb"
              v-bind="play('Item')"
            >
              <a class="breadcrumb-link" :href="`#${name}`">{{ name }}</a>
            </OverflowList.Item>
            <OverflowList.Indicator
              v-if="index === 0"
              class="overflow-list-crumb"
              v-slot="state"
              v-bind="play('Indicator')"
            >
              <Menu.Root>
                <Menu.Trigger class="breadcrumb-ellipsis-trigger" :aria-label="state.label">
                  …
                </Menu.Trigger>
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
          </template>
        </OverflowList.Root>
      </nav>
    </div>
    <p class="muted">The first and last crumbs stay; the rest hide from the start.</p>
  </div>
</template>
