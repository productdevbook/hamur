<script setup lang="ts">
import { ref } from 'vue'
import { JsonTreeView } from '@hamur/ui-vue/json-tree-view'
import { play } from './_play'

const order = {
  id: 'A-1042',
  customer: { name: 'Ada Lovelace', email: 'ada@example.com' },
  address: { city: 'London', geo: { lat: 51.5072, lng: -0.1276 } },
  items: [
    { sku: 'KB-100', name: 'Keyboard', qty: 1, price: 89.5 },
    { sku: 'MS-200', name: 'Mouse', qty: 2, price: 24 },
    { sku: 'CB-300', name: 'Cable', qty: 3, price: 6.25 },
  ],
  paid: true,
  note: null,
}

const query = ref('')
const count = ref(0)
</script>

<template>
  <div class="stack">
    <div class="row">
      <input
        v-model="query"
        class="input"
        type="search"
        aria-label="Search the order"
        placeholder="Search keys and values"
      />
    </div>
    <p class="json-tree-readout">
      {{ query ? `${count} ${count === 1 ? 'match' : 'matches'}` : 'Type to search' }}
    </p>
    <JsonTreeView.Root
      class="json-tree"
      aria-label="Order"
      :value="order"
      :query="query"
      @match-count-change="count = $event"
      v-bind="play('Root')"
    >
      <template #default="node">
        <JsonTreeView.Item :node="node" class="json-tree-item" v-bind="play('Item')">
          <JsonTreeView.ItemContent class="json-tree-row" v-bind="play('ItemContent')">
            <JsonTreeView.ItemToggle
              keep-mounted
              class="json-tree-toggle"
              v-bind="play('ItemToggle')"
            >
              <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
                <path d="M6 4l4 4-4 4" />
              </svg>
            </JsonTreeView.ItemToggle>
            <JsonTreeView.Key class="json-tree-key" v-bind="play('Key')" />
            <template v-if="node.key !== null">{{ ': ' }}</template>
            <JsonTreeView.Value class="json-tree-value" v-bind="play('Value')" />
            <JsonTreeView.Count class="json-tree-count" v-bind="play('Count')" />
          </JsonTreeView.ItemContent>
          <JsonTreeView.Group v-bind="play('Group')" />
        </JsonTreeView.Item>
      </template>
    </JsonTreeView.Root>
  </div>
</template>
