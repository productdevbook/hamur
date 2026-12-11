<script setup lang="ts">
import { ref } from 'vue'
import { Splitter, type SplitterRootActions } from '@hamur/ui-vue/splitter'

const links = ['Inbox', 'Drafts', 'Sent']
const actions: { current: SplitterRootActions | null } = { current: null }
const collapsed = ref(false)
function toggle() {
  if (collapsed.value) actions.current?.expand('sidebar')
  else actions.current?.collapse('sidebar')
}
</script>

<template>
  <div class="stack splitter-example">
    <div class="splitter-toolbar">
      <button
        type="button"
        class="button"
        :aria-expanded="!collapsed"
        aria-controls="splitter-sidebar"
        @click="toggle"
      >
        Sidebar
      </button>
    </div>
    <Splitter.Root
      class="splitter splitter-collapsible"
      :actions-ref="actions"
      @value-change="(value) => (collapsed = value.sidebar < 30)"
    >
      <Splitter.Panel
        value="sidebar"
        id="splitter-sidebar"
        aria-label="Sidebar"
        :default-size="35"
        :min-size="30"
        collapsible
        :collapsed-size="14"
        class="splitter-panel"
      >
        <nav class="splitter-nav" aria-label="Mail">
          <a
            v-for="link in links"
            :key="link"
            :href="`#${link.toLowerCase()}`"
            class="splitter-nav-item"
          >
            <span class="splitter-nav-icon" aria-hidden="true"></span>
            <span class="splitter-nav-label">{{ link }}</span>
          </a>
        </nav>
      </Splitter.Panel>
      <Splitter.Separator class="splitter-separator" />
      <Splitter.Panel value="main" aria-label="Main" :min-size="40" class="splitter-panel">
        <div class="splitter-pane">
          <p class="splitter-pane-title">Main</p>
          <p class="muted">Enter or a double-click on the line collapses the sidebar to a rail.</p>
        </div>
      </Splitter.Panel>
    </Splitter.Root>
  </div>
</template>
