import { Component } from '@angular/core'
import { Sidebar } from '@hamur/ui-angular/sidebar'

const SECTIONS = [
  { href: '#overview', label: 'Overview' },
  { href: '#install', label: 'Installation' },
  { href: '#usage', label: 'Usage' },
  { href: '#api', label: 'API reference' },
]

@Component({
  selector: 'sidebar-right-example',
  imports: [Sidebar],
  template: `
    <div hamurSidebarRoot
      class="sidebar"
      side="end"
      collapsedTo="hidden"
      [shortcut]="null"
      [labels]="{ sidebar: 'On this page', trigger: 'On this page' }"
    >
      <div hamurSidebarPanel class="sidebar-panel">
        <div hamurSidebarHeader class="sidebar-header">
          <span class="sidebar-text">On this page</span>
          <button hamurSidebarClose class="sidebar-icon-button sidebar-close">
            <svg class="sidebar-icon" viewBox="0 0 16 16" aria-hidden="true">
              <path d="M4 4l8 8M12 4l-8 8" />
            </svg>
          </button>
        </div>
        <div hamurSidebarContent class="sidebar-content">
          <nav hamurSidebarNav aria-label="On this page">
            <ul hamurSidebarMenu class="sidebar-menu">
              @for (section of SECTIONS; track section.href; let index = $index) {
                <li hamurSidebarMenuItem class="sidebar-item">
                  <a hamurSidebarMenuButton
                    class="sidebar-button"
                    [attr.href]="section.href"
                    [active]="index === 0"
                  >
                    <span hamurSidebarMenuLabel class="sidebar-label">
                      {{ section.label }}
                    </span>
                  </a>
                </li>
              }
            </ul>
          </nav>
        </div>
      </div>
      <div hamurSidebarResizeHandle class="sidebar-handle"></div>
      <div class="sidebar-main">
        <div class="sidebar-topbar">
          <span>Getting started</span>
          <button hamurSidebarTrigger class="sidebar-icon-button sidebar-topbar-end">
            <svg class="sidebar-icon" viewBox="0 0 16 16" aria-hidden="true">
              <path d="M2 3h12v10H2zM10 3v10" />
            </svg>
          </button>
        </div>
        <p class="muted sidebar-page">
          The panel sits on the end side and hides completely when collapsed.
        </p>
      </div>
    </div>
  `,
})
export default class Example {
  protected readonly SECTIONS = SECTIONS
}
