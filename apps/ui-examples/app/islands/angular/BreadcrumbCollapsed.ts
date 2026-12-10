import { Component } from '@angular/core'
import { Breadcrumb } from '@hamur/ui-angular/breadcrumb'
import { Menu } from '@hamur/ui-angular/menu'

interface Level {
  label: string
  href: string
}

@Component({
  selector: 'breadcrumb-collapsed-example',
  imports: [Breadcrumb, Menu],
  template: `
    <nav hamurBreadcrumbRoot>
      <ol hamurBreadcrumbList class="breadcrumb-list">
        <ng-template
          hamurBreadcrumbCollection
          [items]="levels"
          [maxItems]="4"
          [itemsAfterCollapse]="2"
          let-entry
        >
          @if (!(entry.type === 'ellipsis' ? entry.start === 0 : entry.first)) {
            <li hamurBreadcrumbSeparator class="breadcrumb-separator"></li>
          }
          <li hamurBreadcrumbItem class="breadcrumb-item">
            @if (entry.type === 'ellipsis') {
              <ng-container hamurMenuRoot>
                <button
                  hamurMenuTrigger
                  class="breadcrumb-ellipsis-trigger"
                  [attr.aria-label]="entry.label"
                >
                  <span hamurBreadcrumbEllipsis></span>
                </button>
                <ng-template hamurMenuPortal>
                  <div hamurMenuPositioner [sideOffset]="6" align="start">
                    <div hamurMenuPopup class="menu">
                      @for (level of entry.items; track level.href) {
                        <a
                          hamurMenuLinkItem
                          class="menu-item breadcrumb-menu-link"
                          [href]="level.href"
                        >
                          {{ level.label }}
                        </a>
                      }
                    </div>
                  </div>
                </ng-template>
              </ng-container>
            } @else if (entry.last) {
              <span hamurBreadcrumbPage class="breadcrumb-page">{{ entry.item.label }}</span>
            } @else {
              <a hamurBreadcrumbLink class="breadcrumb-link" [href]="entry.item.href">
                {{ entry.item.label }}
              </a>
            }
          </li>
        </ng-template>
      </ol>
    </nav>
  `,
})
export default class Example {
  levels: Level[] = [
    { label: 'Home', href: '#home' },
    { label: 'Docs', href: '#docs' },
    { label: 'Components', href: '#components' },
    { label: 'Navigation', href: '#navigation' },
    { label: 'Breadcrumb', href: '#breadcrumb' },
    { label: 'API', href: '#api' },
  ]
}
