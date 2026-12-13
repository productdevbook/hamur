<script setup lang="ts">
import { Sidebar } from '@hamur/ui-vue/sidebar'
import { play } from './_play'

const ICONS = {
  panel: 'M2 3h12v10H2zM6 3v10',
  close: 'M4 4l8 8M12 4l-8 8',
  home: 'M2.5 7 8 2.5 13.5 7v6.5h-4v-4h-3v4h-4z',
  inbox: 'M2 9.5h3.5l1 2h3l1-2H14M2 9.5 4 3h8l2 6.5V13H2z',
  folder: 'M2 4h4.5L8 5.5h6V13H2z',
  users: 'M6 7.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5zM1.5 13.5c.5-2.5 2.3-4 4.5-4s4 1.5 4.5 4',
  gear: 'M8 10.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5zM8 1.5v2M8 12.5v2M1.5 8h2M12.5 8h2',
  plus: 'M8 3v10M3 8h10',
  more: 'M3.5 8h.01M8 8h.01M12.5 8h.01',
  chevron: 'M4 6l4 4 4-4',
}
</script>

<template>
  <Sidebar.Root class="sidebar" v-bind="play('Root')">
    <Sidebar.SwipeArea class="sidebar-swipe-area" v-bind="play('SwipeArea')" />
    <Sidebar.Panel class="sidebar-panel" v-bind="play('Panel')">
      <Sidebar.Header class="sidebar-header" v-bind="play('Header')">
        <span class="sidebar-logo" aria-hidden="true">
          A
        </span>
        <span class="sidebar-text">Acme Inc.</span>
        <Sidebar.Close class="sidebar-icon-button sidebar-close" v-bind="play('Close')">
          <svg class="sidebar-icon" viewBox="0 0 16 16" aria-hidden="true"><path :d="ICONS.close" /></svg>
        </Sidebar.Close>
      </Sidebar.Header>
      <Sidebar.Content class="sidebar-content" v-bind="play('Content')">
        <Sidebar.Nav aria-label="Main" v-bind="play('Nav')">
          <Sidebar.Group class="sidebar-group" v-bind="play('Group')">
            <Sidebar.GroupLabel class="sidebar-group-label" v-bind="play('GroupLabel')">
              Platform
            </Sidebar.GroupLabel>
            <Sidebar.GroupAction
              class="sidebar-icon-button sidebar-group-action"
              aria-label="New project"
              v-bind="play('GroupAction')"
            >
              <svg class="sidebar-icon" viewBox="0 0 16 16" aria-hidden="true"><path :d="ICONS.plus" /></svg>
            </Sidebar.GroupAction>
            <Sidebar.GroupContent class="sidebar-group-content" v-bind="play('GroupContent')">
              <Sidebar.Menu class="sidebar-menu" v-bind="play('Menu')">
                <Sidebar.MenuItem class="sidebar-item" v-bind="play('MenuItem')">
                  <Sidebar.MenuButton
                    class="sidebar-button"
                    href="#dashboard"
                    active
                    v-bind="play('MenuButton')"
                  >
                    <svg class="sidebar-icon" viewBox="0 0 16 16" aria-hidden="true"><path :d="ICONS.home" /></svg>
                    <Sidebar.MenuLabel class="sidebar-label" v-bind="play('MenuLabel')">
                      Dashboard
                    </Sidebar.MenuLabel>
                  </Sidebar.MenuButton>
                </Sidebar.MenuItem>
                <Sidebar.MenuItem class="sidebar-item" v-bind="play('MenuItem')">
                  <Sidebar.MenuButton class="sidebar-button" href="#inbox" v-bind="play('MenuButton')">
                    <svg class="sidebar-icon" viewBox="0 0 16 16" aria-hidden="true"><path :d="ICONS.inbox" /></svg>
                    <Sidebar.MenuLabel class="sidebar-label" v-bind="play('MenuLabel')">
                      Inbox
                    </Sidebar.MenuLabel>
                  </Sidebar.MenuButton>
                  <Sidebar.MenuBadge class="sidebar-badge" v-bind="play('MenuBadge')">
                    4
                  </Sidebar.MenuBadge>
                  <Sidebar.MenuAction
                    class="sidebar-icon-button sidebar-action"
                    aria-label="Inbox options"
                    v-bind="play('MenuAction')"
                  >
                    <svg class="sidebar-icon" viewBox="0 0 16 16" aria-hidden="true"><path :d="ICONS.more" /></svg>
                  </Sidebar.MenuAction>
                </Sidebar.MenuItem>
                <Sidebar.MenuItem class="sidebar-item" v-bind="play('MenuItem')">
                  <Sidebar.SubmenuTrigger class="sidebar-button" v-bind="play('SubmenuTrigger')">
                    <svg class="sidebar-icon" viewBox="0 0 16 16" aria-hidden="true"><path :d="ICONS.folder" /></svg>
                    <Sidebar.MenuLabel class="sidebar-label" v-bind="play('MenuLabel')">
                      Projects
                    </Sidebar.MenuLabel>
                    <svg class="sidebar-icon" viewBox="0 0 16 16" aria-hidden="true"><path :d="ICONS.chevron" /></svg>
                  </Sidebar.SubmenuTrigger>
                  <Sidebar.Submenu class="sidebar-submenu" v-bind="play('Submenu')">
                    <div class="sidebar-flyout-title">Projects</div>
                    <Sidebar.Menu class="sidebar-menu" v-bind="play('Menu')">
                      <Sidebar.MenuItem class="sidebar-item" v-bind="play('MenuItem')">
                        <Sidebar.MenuButton
                          class="sidebar-button"
                          href="#website"
                          v-bind="play('MenuButton')"
                        >
                          <Sidebar.MenuLabel class="sidebar-label" v-bind="play('MenuLabel')">
                            Website
                          </Sidebar.MenuLabel>
                        </Sidebar.MenuButton>
                      </Sidebar.MenuItem>
                      <Sidebar.MenuItem class="sidebar-item" v-bind="play('MenuItem')">
                        <Sidebar.MenuButton
                          class="sidebar-button"
                          href="#mobile-app"
                          v-bind="play('MenuButton')"
                        >
                          <Sidebar.MenuLabel class="sidebar-label" v-bind="play('MenuLabel')">
                            Mobile app
                          </Sidebar.MenuLabel>
                        </Sidebar.MenuButton>
                      </Sidebar.MenuItem>
                    </Sidebar.Menu>
                  </Sidebar.Submenu>
                </Sidebar.MenuItem>
              </Sidebar.Menu>
            </Sidebar.GroupContent>
          </Sidebar.Group>
          <Sidebar.Group class="sidebar-group" v-bind="play('Group')">
            <Sidebar.GroupLabel class="sidebar-group-label" v-bind="play('GroupLabel')">
              Workspace
            </Sidebar.GroupLabel>
            <Sidebar.GroupTrigger
              class="sidebar-icon-button sidebar-group-trigger"
              aria-label="Workspace"
              v-bind="play('GroupTrigger')"
            >
              <svg class="sidebar-icon" viewBox="0 0 16 16" aria-hidden="true"><path :d="ICONS.chevron" /></svg>
            </Sidebar.GroupTrigger>
            <Sidebar.GroupContent class="sidebar-group-content" v-bind="play('GroupContent')">
              <Sidebar.Menu class="sidebar-menu" v-bind="play('Menu')">
                <Sidebar.MenuItem class="sidebar-item" v-bind="play('MenuItem')">
                  <Sidebar.MenuButton class="sidebar-button" href="#members" v-bind="play('MenuButton')">
                    <svg class="sidebar-icon" viewBox="0 0 16 16" aria-hidden="true"><path :d="ICONS.users" /></svg>
                    <Sidebar.MenuLabel class="sidebar-label" v-bind="play('MenuLabel')">
                      Members
                    </Sidebar.MenuLabel>
                  </Sidebar.MenuButton>
                </Sidebar.MenuItem>
                <Sidebar.MenuItem class="sidebar-item" v-bind="play('MenuItem')">
                  <Sidebar.MenuButton class="sidebar-button" href="#settings" v-bind="play('MenuButton')">
                    <svg class="sidebar-icon" viewBox="0 0 16 16" aria-hidden="true"><path :d="ICONS.gear" /></svg>
                    <Sidebar.MenuLabel class="sidebar-label" v-bind="play('MenuLabel')">
                      Settings
                    </Sidebar.MenuLabel>
                  </Sidebar.MenuButton>
                </Sidebar.MenuItem>
              </Sidebar.Menu>
            </Sidebar.GroupContent>
          </Sidebar.Group>
        </Sidebar.Nav>
      </Sidebar.Content>
      <Sidebar.Footer class="sidebar-footer" v-bind="play('Footer')">
        <span class="sidebar-avatar" aria-hidden="true">
          AL
        </span>
        <span class="sidebar-text">Ada Lovelace</span>
      </Sidebar.Footer>
    </Sidebar.Panel>
    <Sidebar.ResizeHandle class="sidebar-handle" v-bind="play('ResizeHandle')" />
    <div class="sidebar-main">
      <div class="sidebar-topbar">
        <Sidebar.Trigger class="sidebar-icon-button" v-bind="play('Trigger')">
          <svg class="sidebar-icon" viewBox="0 0 16 16" aria-hidden="true"><path :d="ICONS.panel" /></svg>
        </Sidebar.Trigger>
        <span>Dashboard</span>
      </div>
      <p class="muted sidebar-page">
        Collapse the sidebar to its rail with the button or Ctrl+B (⌘B on a Mac), drag or arrow
        its edge to resize it; on a narrow screen it is a drawer.
      </p>
    </div>
  </Sidebar.Root>
</template>
