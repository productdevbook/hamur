import { Component } from '@angular/core'
import { NavigationMenu } from '@hamur/ui-angular/navigation-menu'

@Component({
  selector: 'navigation-menu-example',
  imports: [NavigationMenu],
  template: `
    <nav hamurNavigationMenuRoot class="nav">
      <ul hamurNavigationMenuList class="nav-list">
        @for (item of items; track item.value) {
          <li hamurNavigationMenuItem [value]="item.value">
            <button hamurNavigationMenuTrigger class="nav-trigger">
              {{ item.label }}
              <span hamurNavigationMenuIcon class="nav-icon"></span>
            </button>
            <div hamurNavigationMenuContent class="nav-content">
              @for (link of item.links; track link.href) {
                <a hamurNavigationMenuLink class="nav-link" [href]="link.href">
                  <span class="nav-link-title">{{ link.title }}</span>
                  <span class="muted">{{ link.text }}</span>
                </a>
              }
            </div>
          </li>
        }
        <li hamurNavigationMenuItem>
          <a hamurNavigationMenuLink class="nav-trigger" href="#changelog">Changelog</a>
        </li>
      </ul>
      <ng-template hamurNavigationMenuPortal>
        <div
          hamurNavigationMenuPositioner
          class="nav-positioner"
          [sideOffset]="8"
          [collisionPadding]="16"
        >
          <nav hamurNavigationMenuPopup class="nav-popup">
            <div hamurNavigationMenuArrow class="arrow"></div>
            <div hamurNavigationMenuViewport class="nav-viewport"></div>
          </nav>
        </div>
      </ng-template>
    </nav>
  `,
})
export default class Example {
  items = [
    {
      value: 'guides',
      label: 'Guides',
      links: [
        { href: '#quick-start', title: 'Quick start', text: 'Install and build your first part.' },
        { href: '#accessibility', title: 'Accessibility', text: 'How the parts stay accessible.' },
      ],
    },
    {
      value: 'handbook',
      label: 'Handbook',
      links: [
        { href: '#styling', title: 'Styling', text: 'Plain CSS, Tailwind or CSS modules.' },
        { href: '#animation', title: 'Animation', text: 'Transitions on the data attributes.' },
        { href: '#composition', title: 'Composition', text: 'Swap in your own elements.' },
      ],
    },
  ]
}
