import { Component, signal } from '@angular/core'
import { Sidebar } from '@hamur/ui-angular/sidebar'
import { Tooltip } from '@hamur/ui-angular/tooltip'

const ITEMS = [
  { href: '#home', label: 'Home', icon: 'M2.5 7 8 2.5 13.5 7v6.5h-4v-4h-3v4h-4z' },
  { href: '#inbox', label: 'Inbox', icon: 'M2 9.5h3.5l1 2h3l1-2H14M2 9.5 4 3h8l2 6.5V13H2z' },
  { href: '#projects', label: 'Projects', icon: 'M2 4h4.5L8 5.5h6V13H2z' },
]

@Component({
  selector: 'sidebar-rail-tooltips-example',
  imports: [Sidebar, Tooltip],
  template: `
    <ng-container hamurTooltipProvider>
      <div
        hamurSidebarRoot
        class="sidebar sidebar-inline"
        [open]="open()"
        [drawerQuery]="null"
        [shortcut]="null"
        (openChange)="open.set($event.open)"
      >
        <div hamurSidebarPanel class="sidebar-panel">
          <div hamurSidebarContent class="sidebar-content">
            <nav hamurSidebarNav aria-label="Main">
              <ul hamurSidebarMenu class="sidebar-menu">
                @for (item of ITEMS; track item.href; let index = $index) {
                  <li hamurSidebarMenuItem class="sidebar-item">
                    <ng-container hamurTooltipRoot [disabled]="open()">
                      <a
                        hamurSidebarMenuButton
                        hamurTooltipTrigger
                        class="sidebar-button"
                        [attr.href]="item.href"
                        [active]="index === 0"
                      >
                        <svg class="sidebar-icon" viewBox="0 0 16 16" aria-hidden="true">
                          <path [attr.d]="item.icon" />
                        </svg>
                        <span hamurSidebarMenuLabel class="sidebar-label">{{ item.label }}</span>
                      </a>
                      <ng-template hamurTooltipPortal>
                        <div hamurTooltipPositioner side="inline-end" [sideOffset]="8">
                          <div hamurTooltipPopup class="tooltip">{{ item.label }}</div>
                        </div>
                      </ng-template>
                    </ng-container>
                  </li>
                }
              </ul>
            </nav>
          </div>
        </div>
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
            In the rail each item shows its label as a tooltip on hover and focus; expanded, the
            tooltips are off.
          </p>
        </div>
      </div>
    </ng-container>
  `,
})
export default class Example {
  protected readonly ITEMS = ITEMS
  protected readonly open = signal(false)
}
