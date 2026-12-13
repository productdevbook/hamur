<script setup lang="ts">
import { Sidebar } from '@hamur/ui-vue/sidebar'
import { play } from './_play'

const ITEMS = [
  { href: '#home', label: 'Home', icon: 'M2.5 7 8 2.5 13.5 7v6.5h-4v-4h-3v4h-4z' },
  { href: '#inbox', label: 'Inbox', icon: 'M2 9.5h3.5l1 2h3l1-2H14M2 9.5 4 3h8l2 6.5V13H2z' },
  { href: '#projects', label: 'Projects', icon: 'M2 4h4.5L8 5.5h6V13H2z' },
]
</script>

<template>
  <Sidebar.Root
    class="sidebar"
    storage-key="sidebar-persisted-example"
    :shortcut="null"
    storage="local"
    v-bind="play('Root')"
  >
    <Sidebar.Panel class="sidebar-panel" v-bind="play('Panel')">
      <Sidebar.Content class="sidebar-content" v-bind="play('Content')">
        <Sidebar.Nav aria-label="Main" v-bind="play('Nav')">
          <Sidebar.Menu class="sidebar-menu" v-bind="play('Menu')">
              <Sidebar.MenuItem
                v-for="(item, index) in ITEMS"
                :key="item.href"
                class="sidebar-item" v-bind="play('MenuItem')">
                <Sidebar.MenuButton
                  class="sidebar-button"
                  :href="item.href"
                  :active="index === 0"
                  v-bind="play('MenuButton')"
                >
                  <svg class="sidebar-icon" viewBox="0 0 16 16" aria-hidden="true">
                    <path :d="item.icon" />
                  </svg>
                  <Sidebar.MenuLabel class="sidebar-label" v-bind="play('MenuLabel')">
                    {{ item.label }}
                  </Sidebar.MenuLabel>
                </Sidebar.MenuButton>
              </Sidebar.MenuItem>
          </Sidebar.Menu>
        </Sidebar.Nav>
      </Sidebar.Content>
      <Sidebar.Close class="sidebar-icon-button sidebar-close" v-bind="play('Close')">
        <svg class="sidebar-icon" viewBox="0 0 16 16" aria-hidden="true">
          <path d="M4 4l8 8M12 4l-8 8" />
        </svg>
      </Sidebar.Close>
    </Sidebar.Panel>
    <Sidebar.ResizeHandle class="sidebar-handle" v-bind="play('ResizeHandle')" />
    <div class="sidebar-main">
      <div class="sidebar-topbar">
        <Sidebar.Trigger class="sidebar-icon-button" v-bind="play('Trigger')">
          <svg class="sidebar-icon" viewBox="0 0 16 16" aria-hidden="true">
            <path d="M2 3h12v10H2zM6 3v10" />
          </svg>
        </Sidebar.Trigger>
        <span>Home</span>
      </div>
      <p class="muted sidebar-page">
        Collapse or resize the sidebar, then reload: the state comes back from local storage
        before the first paint.
      </p>
    </div>
  </Sidebar.Root>
</template>
