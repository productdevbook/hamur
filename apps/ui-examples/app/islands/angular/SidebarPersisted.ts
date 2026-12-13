import { Component } from '@angular/core'
import { Sidebar } from '@hamur/ui-angular/sidebar'

const ITEMS = [
  { href: '#home', label: 'Home', icon: 'M2.5 7 8 2.5 13.5 7v6.5h-4v-4h-3v4h-4z' },
  { href: '#inbox', label: 'Inbox', icon: 'M2 9.5h3.5l1 2h3l1-2H14M2 9.5 4 3h8l2 6.5V13H2z' },
  { href: '#projects', label: 'Projects', icon: 'M2 4h4.5L8 5.5h6V13H2z' },
]

@Component({
  selector: 'sidebar-persisted-example',
  imports: [Sidebar],
  template: `
    <div hamurSidebarRoot
      class="sidebar"
      storageKey="sidebar-persisted-example"
      [shortcut]="null"
      storage="local"
    >
      <div hamurSidebarPanel class="sidebar-panel">
        <div hamurSidebarContent class="sidebar-content">
          <nav hamurSidebarNav aria-label="Main">
            <ul hamurSidebarMenu class="sidebar-menu">
              @for (item of ITEMS; track item.href; let index = $index) {
                <li hamurSidebarMenuItem class="sidebar-item">
                  <a hamurSidebarMenuButton
                    class="sidebar-button"
                    [attr.href]="item.href"
                    [active]="index === 0"
                  >
                    <svg class="sidebar-icon" viewBox="0 0 16 16" aria-hidden="true">
                      <path [attr.d]="item.icon" />
                    </svg>
                    <span hamurSidebarMenuLabel class="sidebar-label">
                      {{ item.label }}
                    </span>
                  </a>
                </li>
              }
            </ul>
          </nav>
        </div>
        <button hamurSidebarClose class="sidebar-icon-button sidebar-close">
          <svg class="sidebar-icon" viewBox="0 0 16 16" aria-hidden="true">
            <path d="M4 4l8 8M12 4l-8 8" />
          </svg>
        </button>
      </div>
      <div hamurSidebarResizeHandle class="sidebar-handle"></div>
      <div class="sidebar-main">
        <div class="sidebar-topbar">
          <button hamurSidebarTrigger class="sidebar-icon-button">
            <svg class="sidebar-icon" viewBox="0 0 16 16" aria-hidden="true">
              <path d="M2 3h12v10H2zM6 3v10" />
            </svg>
          </button>
          <span>Home</span>
        </div>
        <p class="muted sidebar-page">
          Collapse or resize the sidebar, then reload: the state comes back from local storage
          before the first paint.
        </p>
      </div>
    </div>
  `,
})
export default class Example {
  protected readonly ITEMS = ITEMS
}
