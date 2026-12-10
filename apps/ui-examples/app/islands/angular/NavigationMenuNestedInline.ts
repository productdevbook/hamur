import { Component } from '@angular/core'
import { NavigationMenu } from '@hamur/ui-angular/navigation-menu'

@Component({
  selector: 'navigation-menu-nested-inline-example',
  imports: [NavigationMenu],
  template: `
    <nav hamurNavigationMenuRoot class="nav">
      <ul hamurNavigationMenuList class="nav-list">
        <li hamurNavigationMenuItem>
          <button hamurNavigationMenuTrigger class="nav-trigger">
            Product
            <span hamurNavigationMenuIcon class="nav-icon"></span>
          </button>
          <div hamurNavigationMenuContent>
            <div hamurNavigationMenuRoot orientation="vertical" defaultValue="developers">
              <div class="nav-inline">
                <ul hamurNavigationMenuList class="nav-inline-list">
                  @for (menu of audienceMenus; track menu.value) {
                    <li hamurNavigationMenuItem [value]="menu.value">
                      <button hamurNavigationMenuTrigger class="nav-card">
                        <span class="nav-card-title">{{ menu.label }}</span>
                        <span class="nav-card-text">{{ menu.hint }}</span>
                      </button>
                      <div hamurNavigationMenuContent class="nav-inline-content">
                        <div>
                          <h4 class="nav-card-title">{{ menu.title }}</h4>
                          <p class="nav-card-text">{{ menu.description }}</p>
                        </div>
                        <ul class="nav-card-list">
                          @for (link of menu.links; track link.href) {
                            <li>
                              <a hamurNavigationMenuLink class="nav-card" [href]="link.href">
                                <h5 class="nav-card-title">{{ link.title }}</h5>
                                <p class="nav-card-text">{{ link.description }}</p>
                              </a>
                            </li>
                          }
                        </ul>
                      </div>
                    </li>
                  }
                </ul>
                <div hamurNavigationMenuViewport class="nav-inline-viewport"></div>
              </div>
            </div>
          </div>
        </li>
        <li hamurNavigationMenuItem>
          <button hamurNavigationMenuTrigger class="nav-trigger">
            Learn
            <span hamurNavigationMenuIcon class="nav-icon"></span>
          </button>
          <div hamurNavigationMenuContent>
            <div class="nav-inline-content">
              <div>
                <h4 class="nav-card-title">{{ guidesPanel.title }}</h4>
                <p class="nav-card-text">{{ guidesPanel.description }}</p>
              </div>
              <ul class="nav-card-list">
                @for (link of guideLinks; track link.href) {
                  <li>
                    <a hamurNavigationMenuLink class="nav-card" [href]="link.href">
                      <h5 class="nav-card-title">{{ link.title }}</h5>
                      <p class="nav-card-text">{{ link.description }}</p>
                    </a>
                  </li>
                }
              </ul>
            </div>
          </div>
        </li>
        <li hamurNavigationMenuItem>
          <a hamurNavigationMenuLink class="nav-trigger" href="#releases">Releases</a>
        </li>
        <li hamurNavigationMenuItem>
          <a hamurNavigationMenuLink class="nav-trigger" href="https://github.com/mui/base-ui"
            >GitHub</a
          >
        </li>
      </ul>
      <ng-template hamurNavigationMenuPortal>
        <div
          hamurNavigationMenuPositioner
          class="nav-positioner"
          [sideOffset]="10"
          [collisionPadding]="collisionPadding"
          [collisionAvoidance]="{ side: 'none' }"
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
  audienceMenus = [
    {
      value: 'developers',
      label: 'Developers',
      hint: 'Go from idea to UI faster.',
      title: 'Build product UI without giving up control',
      description:
        'Start with accessible parts and shape them to your app instead of working around a preset design system.',
      links: [
        {
          href: '#quick-start',
          title: 'Quick start',
          description: 'Install Base UI and get your first interactive primitive on screen fast.',
        },
        {
          href: '#composition',
          title: 'Composition',
          description: 'Wrap and combine parts to match your product structure without hacks.',
        },
      ],
    },
    {
      value: 'systems',
      label: 'Design Systems',
      hint: 'Keep patterns aligned across teams.',
      title: 'Turn shared standards into working components',
      description:
        'Connect tokens, states, and accessibility rules once, then give every product team the same solid starting point.',
      links: [
        {
          href: '#styling',
          title: 'Styling',
          description: 'Map tokens and component states to your own CSS or utility setup.',
        },
        {
          href: '#accessibility',
          title: 'Accessibility',
          description: 'Review keyboard support and semantic defaults before anything ships.',
        },
        {
          href: '#tooltip',
          title: 'Tooltip',
          description: 'Set one clear pattern for lightweight help, hints, and field guidance.',
        },
        {
          href: '#popover',
          title: 'Popover',
          description: 'Handle richer anchored panels like menus, inspectors, and onboarding.',
        },
      ],
    },
    {
      value: 'managers',
      label: 'Engineering Leads',
      hint: 'Roll out shared UI without drag.',
      title: 'Give squads clear defaults and room to move',
      description:
        'Use the docs to align on quality bars, upgrades, and extension points while still leaving teams space to customize.',
      links: [
        {
          href: '#releases',
          title: 'Releases',
          description: 'Track version changes and migration notes before upgrades surprise teams.',
        },
        {
          href: '#typescript',
          title: 'TypeScript',
          description: 'See how the primitives type custom wrappers and shared abstractions.',
        },
        {
          href: '#forms',
          title: 'Forms',
          description: 'Standardize validation and field patterns teams reach for constantly.',
        },
      ],
    },
    {
      value: 'startups',
      label: 'Startups',
      hint: 'Ship polished basics while things change.',
      title: 'Get sturdy UI foundations in place early',
      description:
        'Cover the hard interaction details now so your team can spend more time on the product ideas that actually differentiate you.',
      links: [
        {
          href: '#quick-start',
          title: 'Quick start',
          description: 'Get the package installed and your first component working in minutes.',
        },
        {
          href: '#menu',
          title: 'Menu',
          description: 'Add action menus with keyboard support and focus handling already done.',
        },
        {
          href: '#dialog',
          title: 'Dialog',
          description: 'Launch settings or upgrade flows without rebuilding focus management.',
        },
      ],
    },
  ]

  guidesPanel = {
    title: 'Where teams usually start',
    description:
      'These are the docs people reach for first when they are turning a prototype into shared UI.',
  }

  guideLinks = [
    {
      href: '#accessibility',
      title: 'Accessibility handbook',
      description: 'Take a practical pass over focus order, semantics, and keyboard support.',
    },
    {
      href: '#composition',
      title: 'Composition handbook',
      description: 'Learn when to wrap parts, share behavior, and expose flexible APIs.',
    },
    {
      href: '#styling',
      title: 'Styling handbook',
      description: 'Apply tokens and state styles without fighting the underlying markup.',
    },
  ]

  collisionPadding = { top: 5, bottom: 5, left: 20, right: 20 }
}
