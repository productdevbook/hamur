import { Component } from '@angular/core'
import {
  SectionNav,
  SectionNavList,
  SectionNavItem,
  SectionNavLink,
  SectionNavIndicator,
} from '@hamur/ui/angular/section-nav/section-nav'

@Component({
  selector: 'ui-section-nav-demo',
  imports: [SectionNav, SectionNavList, SectionNavItem, SectionNavLink, SectionNavIndicator],
  template: `
    <nav uiSectionNav class="max-w-sm" aria-label="On this page">
      <ul uiSectionNavList>
        <li uiSectionNavItem>
          <a uiSectionNavLink href="#installation" [active]="current === 0" (click)="current = 0"
            >Install</a
          >
        </li>
        <li uiSectionNavItem>
          <a uiSectionNavLink href="#usage" [active]="current === 1" (click)="current = 1">Usage</a>
        </li>
        <li uiSectionNavItem>
          <a uiSectionNavLink href="#files" [active]="current === 2" (click)="current = 2">Files</a>
        </li>
        <li uiSectionNavIndicator></li>
      </ul>
    </nav>
  `,
})
export default class Example {
  current = 0
}
