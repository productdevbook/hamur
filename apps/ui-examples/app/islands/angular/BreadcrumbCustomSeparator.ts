import { Component } from '@angular/core'
import { Breadcrumb } from '@hamur/ui-angular/breadcrumb'

@Component({
  selector: 'breadcrumb-custom-separator-example',
  imports: [Breadcrumb],
  template: `
    <nav hamurBreadcrumbRoot>
      <ol hamurBreadcrumbList class="breadcrumb-list">
        @for (level of trail; track level.href) {
          <li hamurBreadcrumbItem class="breadcrumb-item">
            <a hamurBreadcrumbLink class="breadcrumb-link" [href]="level.href">{{ level.label }}</a>
          </li>
          <li hamurBreadcrumbSeparator class="breadcrumb-separator">
            <svg class="breadcrumb-icon" viewBox="0 0 16 16" fill="none" aria-hidden="true">
              <path d="M6 3.5 10.5 8 6 12.5" stroke="currentColor" stroke-width="1.5" />
            </svg>
          </li>
        }
        <li hamurBreadcrumbItem class="breadcrumb-item">
          <span hamurBreadcrumbPage class="breadcrumb-page">Security</span>
        </li>
      </ol>
    </nav>
  `,
})
export default class Example {
  trail = [
    { label: 'Home', href: '#home' },
    { label: 'Settings', href: '#settings' },
    { label: 'Account', href: '#account' },
  ]
}
