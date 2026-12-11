<script setup lang="ts">
import { computed, ref } from 'vue'
import { Cascader } from '@hamur/ui-vue/cascader'
import { play } from './_play'

const labels: Record<string, string> = {
  europe: 'Europe',
  france: 'France',
  paris: 'Paris',
  lyon: 'Lyon',
  germany: 'Germany',
  berlin: 'Berlin',
  asia: 'Asia',
  japan: 'Japan',
  tokyo: 'Tokyo',
  osaka: 'Osaka',
  antarctica: 'Antarctica',
}
// What the server would answer; the columns ask for a parent's children when it is highlighted.
const server: Record<string, string[]> = {
  europe: ['france', 'germany'],
  france: ['paris', 'lyon'],
  germany: ['berlin'],
  asia: ['japan'],
  japan: ['tokyo', 'osaka'],
}
const roots = ['europe', 'asia', 'antarctica']

function fetchChildren(value: string, signal: AbortSignal) {
  return new Promise<string[]>((resolve, reject) => {
    const timer = setTimeout(() => resolve(server[value]), 600)
    signal.addEventListener('abort', () => {
      clearTimeout(timer)
      reject(signal.reason)
    })
  })
}

const loaded = ref<Record<string, string[]>>({})
const value = ref<string | null>(null)
// A new function when a load lands: the Root rebuilds its model when getItemChildren changes.
const getItemChildren = computed(() => {
  const current = loaded.value
  return (item: string) => current[item] ?? (server[item] ? null : undefined)
})
const itemToStringLabel = (item: string) => labels[item]
const loadChildren = async (item: string, { signal }: { signal: AbortSignal }) => {
  const items = await fetchChildren(item, signal)
  loaded.value = { ...loaded.value, [item]: items }
  return items
}
</script>

<template>
  <div class="stack">
    <!-- No Trigger and no Popup: the columns are the control. null marks children not loaded yet. -->
    <Cascader.Root
      v-model:value="value"
      :items="roots"
      :get-item-children="getItemChildren"
      :item-to-string-label="itemToStringLabel"
      :load-children="loadChildren"
      v-bind="play('Root')"
    >
      <Cascader.Label class="select-label" v-bind="play('Label')">Office</Cascader.Label>
      <Cascader.Columns class="cascader-columns inline" v-bind="play('Columns')">
        <template #column="column">
          <Cascader.Column
            :key="column.level"
            :column="column"
            class="cascader-column"
            v-bind="play('Column')"
          >
            <template #item="item">
              <Cascader.Item :key="item" :value="item" class="cascader-item" v-bind="play('Item')">
                <Cascader.ItemText class="cascader-item-text" v-bind="play('ItemText')" />
                <Cascader.ItemIndicator
                  class="cascader-item-indicator"
                  v-bind="play('ItemIndicator')"
                >
                  <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
                    <path d="M3 8.5l3 3 7-7" />
                  </svg>
                </Cascader.ItemIndicator>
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
    </Cascader.Root>
    <p class="muted">Office: {{ value === null ? '(none)' : labels[value] }}</p>
  </div>
</template>
