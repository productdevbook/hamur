<script setup lang="ts">
import { JsonTreeView } from '@hamur/ui-vue/json-tree-view'
import { play } from './_play'

const profile = {
  id: 4821,
  name: 'Ada Lovelace',
  active: true,
  roles: ['admin', 'editor'],
  address: { city: 'London', country: 'GB', geo: { lat: 51.5072, lng: -0.1276 } },
  manager: null,
}
</script>

<template>
  <JsonTreeView.Root
    class="json-tree"
    aria-label="Profile"
    :value="profile"
    :default-expanded-depth="2"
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
</template>
