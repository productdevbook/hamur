<script setup lang="ts">
import { Sidebar } from '@hamur/ui-vue/sidebar'
import { play } from './_play'

const SECTIONS = [
  { href: '#overview', label: 'Overview' },
  { href: '#install', label: 'Installation' },
  { href: '#usage', label: 'Usage' },
  { href: '#api', label: 'API reference' },
]
</script>

<template>
  <Sidebar.Root
    class="sidebar"
    side="end"
    collapsed-to="hidden"
    :shortcut="null"
    :labels="{ sidebar: 'On this page', trigger: 'On this page' }"
    v-bind="play('Root')"
  >
    <Sidebar.Panel class="sidebar-panel" v-bind="play('Panel')">
      <Sidebar.Header class="sidebar-header" v-bind="play('Header')">
        <span class="sidebar-text">On this page</span>
        <Sidebar.Close class="sidebar-icon-button sidebar-close" v-bind="play('Close')">
          <svg class="sidebar-icon" viewBox="0 0 16 16" aria-hidden="true">
            <path d="M4 4l8 8M12 4l-8 8" />
          </svg>
        </Sidebar.Close>
      </Sidebar.Header>
      <Sidebar.Content class="sidebar-content" v-bind="play('Content')">
        <Sidebar.Nav aria-label="On this page" v-bind="play('Nav')">
          <Sidebar.Menu class="sidebar-menu" v-bind="play('Menu')">
              <Sidebar.MenuItem
                v-for="(section, index) in SECTIONS"
                :key="section.href"
                class="sidebar-item" v-bind="play('MenuItem')">
                <Sidebar.MenuButton
                  class="sidebar-button"
                  :href="section.href"
                  :active="index === 0"
                  v-bind="play('MenuButton')"
                >
                  <Sidebar.MenuLabel class="sidebar-label" v-bind="play('MenuLabel')">
                    {{ section.label }}
                  </Sidebar.MenuLabel>
                </Sidebar.MenuButton>
              </Sidebar.MenuItem>
          </Sidebar.Menu>
        </Sidebar.Nav>
      </Sidebar.Content>
    </Sidebar.Panel>
    <Sidebar.ResizeHandle class="sidebar-handle" v-bind="play('ResizeHandle')" />
    <div class="sidebar-main">
      <div class="sidebar-topbar">
        <span>Getting started</span>
        <Sidebar.Trigger class="sidebar-icon-button sidebar-topbar-end" v-bind="play('Trigger')">
          <svg class="sidebar-icon" viewBox="0 0 16 16" aria-hidden="true">
            <path d="M2 3h12v10H2zM10 3v10" />
          </svg>
        </Sidebar.Trigger>
      </div>
      <p class="muted sidebar-page">
        The panel sits on the end side and hides completely when collapsed.
      </p>
    </div>
  </Sidebar.Root>
</template>
