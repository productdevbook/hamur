import { Component } from '@angular/core'
import { Sidebar } from '@hamur/ui-angular/sidebar'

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

@Component({
  selector: 'sidebar-example',
  imports: [Sidebar],
  template: `
    <div hamurSidebarRoot class="sidebar">
      <div hamurSidebarSwipeArea class="sidebar-swipe-area"></div>
      <div hamurSidebarPanel class="sidebar-panel">
        <div hamurSidebarHeader class="sidebar-header">
          <span class="sidebar-logo" aria-hidden="true">
            A
          </span>
          <span class="sidebar-text">Acme Inc.</span>
          <button hamurSidebarClose class="sidebar-icon-button sidebar-close">
            <svg class="sidebar-icon" viewBox="0 0 16 16" aria-hidden="true"><path [attr.d]="ICONS.close" /></svg>
          </button>
        </div>
        <div hamurSidebarContent class="sidebar-content">
          <nav hamurSidebarNav aria-label="Main">
            <div hamurSidebarGroup class="sidebar-group">
              <div hamurSidebarGroupLabel class="sidebar-group-label">
                Platform
              </div>
              <button hamurSidebarGroupAction
                class="sidebar-icon-button sidebar-group-action"
                aria-label="New project"
              >
                <svg class="sidebar-icon" viewBox="0 0 16 16" aria-hidden="true"><path [attr.d]="ICONS.plus" /></svg>
              </button>
              <div hamurSidebarGroupContent class="sidebar-group-content">
                <ul hamurSidebarMenu class="sidebar-menu">
                  <li hamurSidebarMenuItem class="sidebar-item">
                    <a hamurSidebarMenuButton
                      class="sidebar-button"
                      href="#dashboard"
                      active
                    >
                      <svg class="sidebar-icon" viewBox="0 0 16 16" aria-hidden="true"><path [attr.d]="ICONS.home" /></svg>
                      <span hamurSidebarMenuLabel class="sidebar-label">
                        Dashboard
                      </span>
                    </a>
                  </li>
                  <li hamurSidebarMenuItem class="sidebar-item">
                    <a hamurSidebarMenuButton class="sidebar-button" href="#inbox">
                      <svg class="sidebar-icon" viewBox="0 0 16 16" aria-hidden="true"><path [attr.d]="ICONS.inbox" /></svg>
                      <span hamurSidebarMenuLabel class="sidebar-label">
                        Inbox
                      </span>
                    </a>
                    <span hamurSidebarMenuBadge class="sidebar-badge">
                      4
                    </span>
                    <button hamurSidebarMenuAction
                      class="sidebar-icon-button sidebar-action"
                      aria-label="Inbox options"
                    >
                      <svg class="sidebar-icon" viewBox="0 0 16 16" aria-hidden="true"><path [attr.d]="ICONS.more" /></svg>
                    </button>
                  </li>
                  <li hamurSidebarMenuItem class="sidebar-item">
                    <button hamurSidebarSubmenuTrigger class="sidebar-button">
                      <svg class="sidebar-icon" viewBox="0 0 16 16" aria-hidden="true"><path [attr.d]="ICONS.folder" /></svg>
                      <span hamurSidebarMenuLabel class="sidebar-label">
                        Projects
                      </span>
                      <svg class="sidebar-icon" viewBox="0 0 16 16" aria-hidden="true"><path [attr.d]="ICONS.chevron" /></svg>
                    </button>
                    <div hamurSidebarSubmenu class="sidebar-submenu">
                      <div class="sidebar-flyout-title">Projects</div>
                      <ul hamurSidebarMenu class="sidebar-menu">
                        <li hamurSidebarMenuItem class="sidebar-item">
                          <a hamurSidebarMenuButton
                            class="sidebar-button"
                            href="#website"
                          >
                            <span hamurSidebarMenuLabel class="sidebar-label">
                              Website
                            </span>
                          </a>
                        </li>
                        <li hamurSidebarMenuItem class="sidebar-item">
                          <a hamurSidebarMenuButton
                            class="sidebar-button"
                            href="#mobile-app"
                          >
                            <span hamurSidebarMenuLabel class="sidebar-label">
                              Mobile app
                            </span>
                          </a>
                        </li>
                      </ul>
                    </div>
                  </li>
                </ul>
              </div>
            </div>
            <div hamurSidebarGroup class="sidebar-group">
              <div hamurSidebarGroupLabel class="sidebar-group-label">
                Workspace
              </div>
              <button hamurSidebarGroupTrigger
                class="sidebar-icon-button sidebar-group-trigger"
                aria-label="Workspace"
              >
                <svg class="sidebar-icon" viewBox="0 0 16 16" aria-hidden="true"><path [attr.d]="ICONS.chevron" /></svg>
              </button>
              <div hamurSidebarGroupContent class="sidebar-group-content">
                <ul hamurSidebarMenu class="sidebar-menu">
                  <li hamurSidebarMenuItem class="sidebar-item">
                    <a hamurSidebarMenuButton class="sidebar-button" href="#members">
                      <svg class="sidebar-icon" viewBox="0 0 16 16" aria-hidden="true"><path [attr.d]="ICONS.users" /></svg>
                      <span hamurSidebarMenuLabel class="sidebar-label">
                        Members
                      </span>
                    </a>
                  </li>
                  <li hamurSidebarMenuItem class="sidebar-item">
                    <a hamurSidebarMenuButton class="sidebar-button" href="#settings">
                      <svg class="sidebar-icon" viewBox="0 0 16 16" aria-hidden="true"><path [attr.d]="ICONS.gear" /></svg>
                      <span hamurSidebarMenuLabel class="sidebar-label">
                        Settings
                      </span>
                    </a>
                  </li>
                </ul>
              </div>
            </div>
          </nav>
        </div>
        <div hamurSidebarFooter class="sidebar-footer">
          <span class="sidebar-avatar" aria-hidden="true">
            AL
          </span>
          <span class="sidebar-text">Ada Lovelace</span>
        </div>
      </div>
      <div hamurSidebarResizeHandle class="sidebar-handle"></div>
      <div class="sidebar-main">
        <div class="sidebar-topbar">
          <button hamurSidebarTrigger class="sidebar-icon-button">
            <svg class="sidebar-icon" viewBox="0 0 16 16" aria-hidden="true"><path [attr.d]="ICONS.panel" /></svg>
          </button>
          <span>Dashboard</span>
        </div>
        <p class="muted sidebar-page">
          Collapse the sidebar to its rail with the button or Ctrl+B (⌘B on a Mac), drag or arrow
          its edge to resize it; on a narrow screen it is a drawer.
        </p>
      </div>
    </div>
  `,
})
export default class Example {
  protected readonly ICONS = ICONS
}
