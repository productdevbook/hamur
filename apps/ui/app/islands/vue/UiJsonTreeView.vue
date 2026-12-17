<script setup lang="ts">
import {
  JsonTreeView,
  JsonTreeViewCount,
  JsonTreeViewGroup,
  JsonTreeViewItem,
  JsonTreeViewItemContent,
  JsonTreeViewItemToggle,
  JsonTreeViewKey,
  JsonTreeViewValue,
} from '@hamur/ui/vue/json-tree-view'

const profile = {
  id: 4821,
  name: 'Ada Lovelace',
  active: true,
  roles: ['admin', 'editor'],
  address: { city: 'London', country: 'GB', geo: { lat: 51.5072, lng: -0.1276 } },
  manager: null,
}
</script>

<!-- No shadcn JSON Tree View; the content follows the headless one's demo. -->
<template>
  <JsonTreeView aria-label="Profile" :value="profile" :default-expanded-depth="2" class="max-w-md">
    <template #default="node">
      <JsonTreeViewItem :node="node">
        <JsonTreeViewItemContent>
          <JsonTreeViewItemToggle keep-mounted />
          <JsonTreeViewKey />
          <template v-if="node.key !== null">{{ ': ' }}</template>
          <JsonTreeViewValue />
          <JsonTreeViewCount />
        </JsonTreeViewItemContent>
        <JsonTreeViewGroup />
      </JsonTreeViewItem>
    </template>
  </JsonTreeView>
</template>
