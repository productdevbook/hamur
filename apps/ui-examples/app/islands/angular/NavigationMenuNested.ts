import { Component } from '@angular/core'
import { NavigationMenu } from '@hamur/ui-angular/navigation-menu'

@Component({
  selector: 'navigation-menu-nested-example',
  imports: [NavigationMenu],
  template: `
    <nav hamurNavigationMenuRoot class="nav">
      <ul hamurNavigationMenuList class="nav-list">
        <li hamurNavigationMenuItem>
          <button hamurNavigationMenuTrigger class="nav-trigger">
            Overview
            <span hamurNavigationMenuIcon class="nav-icon"></span>
          </button>
          <div hamurNavigationMenuContent>
            <ul class="nav-card-list wide">
              @for (item of overviewLinks; track item.href) {
                <li>
                  <a hamurNavigationMenuLink class="nav-card" [href]="item.href">
                    <h3 class="nav-card-title">{{ item.title }}</h3>
                    <p class="nav-card-text">{{ item.description }}</p>
                  </a>
                </li>
              }
              <li>
                <div hamurNavigationMenuRoot orientation="vertical">
                  <ul hamurNavigationMenuList class="nav-inline-list">
                    <li hamurNavigationMenuItem>
                      <button hamurNavigationMenuTrigger class="nav-card">
                        <span class="nav-card-title">Handbook</span>
                        <span class="nav-card-text">How to use Base UI effectively.</span>
                        <span hamurNavigationMenuIcon class="nav-icon"></span>
                      </button>
                      <div hamurNavigationMenuContent>
                        <ul class="nav-card-list narrow">
                          @for (item of handbookLinks; track item.href) {
                            <li>
                              <a hamurNavigationMenuLink class="nav-card" [href]="item.href">
                                <h3 class="nav-card-title">{{ item.title }}</h3>
                                <p class="nav-card-text">{{ item.description }}</p>
                              </a>
                            </li>
                          }
                        </ul>
                      </div>
                    </li>
                  </ul>
                  <ng-template hamurNavigationMenuPortal>
                    <div
                      hamurNavigationMenuPositioner
                      class="nav-positioner"
                      [sideOffset]="8"
                      [alignOffset]="-8"
                      align="end"
                      side="right"
                    >
                      <nav hamurNavigationMenuPopup class="nav-popup">
                        <div hamurNavigationMenuViewport class="nav-viewport"></div>
                      </nav>
                    </div>
                  </ng-template>
                </div>
              </li>
            </ul>
          </div>
        </li>
      </ul>
      <ng-template hamurNavigationMenuPortal>
        <div
          hamurNavigationMenuPositioner
          class="nav-positioner"
          [sideOffset]="10"
          [collisionPadding]="collisionPadding"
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
  collisionPadding = { top: 5, bottom: 5, left: 20, right: 20 }

  overviewLinks = [
    {
      href: '#quick-start',
      title: 'Quick Start',
      description: 'Install and assemble your first component.',
    },
    {
      href: '#accessibility',
      title: 'Accessibility',
      description: 'Learn how we build accessible components.',
    },
    {
      href: '#releases',
      title: 'Releases',
      description: 'See what’s new in the latest Base UI versions.',
    },
  ]

  handbookLinks = [
    {
      href: '#styling',
      title: 'Styling',
      description:
        'Base UI components can be styled with plain CSS, Tailwind CSS, CSS-in-JS, or CSS Modules.',
    },
    {
      href: '#animation',
      title: 'Animation',
      description:
        'Base UI components can be animated with CSS transitions, CSS animations, or JavaScript libraries.',
    },
    {
      href: '#composition',
      title: 'Composition',
      description:
        'Base UI components can be replaced and composed with your own existing components.',
    },
  ]
}
