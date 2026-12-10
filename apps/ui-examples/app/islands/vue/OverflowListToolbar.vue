<script setup lang="ts">
import { h, ref } from 'vue'
import { Menu } from '@hamur/ui-vue/menu'
import { OverflowList } from '@hamur/ui-vue/overflow-list'
import { Toolbar } from '@hamur/ui-vue/toolbar'
import { play } from './_play'

const actions = ['Bold', 'Italic', 'Underline', 'Strike', 'Code', 'Link', 'Quote']
const last = ref('nothing yet')
const labels = { indicator: '{count} more items' }
const list = (props: Record<string, unknown>) => h(OverflowList.Root, { ...props, labels })
const button = (props: Record<string, unknown>) => h(Toolbar.Button, props)
const trigger = (props: Record<string, unknown>) => h(Menu.Trigger, props)
</script>

<template>
  <div class="stack">
    <div class="overflow-list-frame">
      <Toolbar.Root
        class="toolbar overflow-list-toolbar"
        aria-label="Formatting"
        :render="list"
        v-bind="play('Root')"
      >
        <OverflowList.Item
          v-for="action in actions"
          :key="action"
          :value="action"
          class="toolbar-button"
          :render="button"
          @click="last = action"
          v-bind="play('Item')"
        >
          {{ action }}
        </OverflowList.Item>
        <OverflowList.Indicator
          class="overflow-list-indicator"
          v-slot="state"
          v-bind="play('Indicator')"
        >
          <Menu.Root>
            <Toolbar.Button class="toolbar-button" :aria-label="state.label" :render="trigger">
              {{ state.hiddenCount }} more
            </Toolbar.Button>
            <Menu.Portal>
              <Menu.Positioner :side-offset="6">
                <Menu.Popup class="menu">
                  <OverflowList.HiddenItems v-slot="entry">
                    <Menu.Item class="menu-item" @click="last = entry.value ?? ''">
                      {{ entry.value }}
                    </Menu.Item>
                  </OverflowList.HiddenItems>
                </Menu.Popup>
              </Menu.Positioner>
            </Menu.Portal>
          </Menu.Root>
        </OverflowList.Indicator>
      </Toolbar.Root>
    </div>
    <p class="muted">Last pressed: {{ last }}</p>
  </div>
</template>
