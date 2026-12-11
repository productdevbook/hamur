<script setup lang="ts">
import { ref } from 'vue'
import { Cascader } from '@hamur/ui-vue/cascader'
import { play } from './_play'

const labels: Record<string, string> = {
  americas: 'Americas',
  canada: 'Canada',
  mexico: 'Mexico',
  brazil: 'Brazil',
  europe: 'Europe',
  france: 'France',
  germany: 'Germany',
  spain: 'Spain',
  asia: 'Asia',
  japan: 'Japan',
  korea: 'Korea',
}
const children: Record<string, string[]> = {
  americas: ['canada', 'mexico', 'brazil'],
  europe: ['france', 'germany', 'spain'],
  asia: ['japan', 'korea'],
}
const roots = ['americas', 'europe', 'asia']

const getItemChildren = (item: string) => children[item]
const itemToStringLabel = (item: string) => labels[item]
const value = ref<string[]>(['france'])
</script>

<template>
  <div class="stack">
    <!-- With cascade, checking a region checks its countries; "parents" keeps a whole region as one value. -->
    <Cascader.Root
      v-model:value="value"
      :items="roots"
      :get-item-children="getItemChildren"
      :item-to-string-label="itemToStringLabel"
      multiple
      cascade
      cascade-value="parents"
      v-bind="play('Root')"
    >
      <div class="field">
        <Cascader.Label class="select-label" v-bind="play('Label')">Markets</Cascader.Label>
        <Cascader.Trigger class="select" v-bind="play('Trigger')">
          <Cascader.Value
            class="select-value cascader-value"
            placeholder="Choose markets"
            v-bind="play('Value')"
          />
          <Cascader.Icon class="select-icon" v-bind="play('Icon')" />
        </Cascader.Trigger>
      </div>
      <Cascader.Portal v-bind="play('Portal')">
        <Cascader.Positioner class="select-positioner" :side-offset="6" v-bind="play('Positioner')">
          <Cascader.Popup class="select-popup cascader-popup" v-bind="play('Popup')">
            <Cascader.Columns
              class="cascader-columns"
              aria-label="Markets"
              v-bind="play('Columns')"
            >
              <template #column="column">
                <Cascader.Column
                  :key="column.level"
                  :column="column"
                  class="cascader-column"
                  v-bind="play('Column')"
                >
                  <template #item="item">
                    <Cascader.Item
                      :key="item"
                      :value="item"
                      class="cascader-item"
                      v-bind="play('Item')"
                    >
                      <Cascader.ItemIndicator
                        keep-mounted
                        class="tree-check"
                        v-bind="play('ItemIndicator')"
                      >
                        <svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true">
                          <path class="tree-check-mark" d="M3 8.5l3 3 7-7" />
                          <path class="tree-check-dash" d="M4 8h8" />
                        </svg>
                      </Cascader.ItemIndicator>
                      <Cascader.ItemText class="cascader-item-text" v-bind="play('ItemText')" />
                      <Cascader.ItemIcon class="cascader-item-icon" v-bind="play('ItemIcon')">
                        <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
                          <path d="M6 4l4 4-4 4" />
                        </svg>
                      </Cascader.ItemIcon>
                    </Cascader.Item>
                  </template>
                </Cascader.Column>
              </template>
            </Cascader.Columns>
          </Cascader.Popup>
        </Cascader.Positioner>
      </Cascader.Portal>
    </Cascader.Root>
    <p class="muted">Value: {{ value.length ? value.join(', ') : '(none)' }}</p>
  </div>
</template>
