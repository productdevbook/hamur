import { NavigationMenu } from '@hamur/ui-solid/navigation-menu'

const audienceMenus = [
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

const guidesPanel = {
  title: 'Where teams usually start',
  description:
    'These are the docs people reach for first when they are turning a prototype into shared UI.',
}

const guideLinks = [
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

export default function NavigationMenuNestedInlineExample() {
  return (
    <NavigationMenu.Root class="nav">
      <NavigationMenu.List class="nav-list">
        <NavigationMenu.Item>
          <NavigationMenu.Trigger class="nav-trigger">
            Product
            <NavigationMenu.Icon class="nav-icon" />
          </NavigationMenu.Trigger>
          <NavigationMenu.Content>
            <NavigationMenu.Root orientation="vertical" defaultValue="developers">
              <div class="nav-inline">
                <NavigationMenu.List class="nav-inline-list">
                  {audienceMenus.map((menu) => (
                    <NavigationMenu.Item value={menu.value}>
                      <NavigationMenu.Trigger class="nav-card">
                        <span class="nav-card-title">{menu.label}</span>
                        <span class="nav-card-text">{menu.hint}</span>
                      </NavigationMenu.Trigger>
                      <NavigationMenu.Content class="nav-inline-content">
                        <div>
                          <h4 class="nav-card-title">{menu.title}</h4>
                          <p class="nav-card-text">{menu.description}</p>
                        </div>
                        <ul class="nav-card-list">
                          {menu.links.map((link) => (
                            <li>
                              <NavigationMenu.Link class="nav-card" href={link.href}>
                                <h5 class="nav-card-title">{link.title}</h5>
                                <p class="nav-card-text">{link.description}</p>
                              </NavigationMenu.Link>
                            </li>
                          ))}
                        </ul>
                      </NavigationMenu.Content>
                    </NavigationMenu.Item>
                  ))}
                </NavigationMenu.List>
                <NavigationMenu.Viewport class="nav-inline-viewport" />
              </div>
            </NavigationMenu.Root>
          </NavigationMenu.Content>
        </NavigationMenu.Item>
        <NavigationMenu.Item>
          <NavigationMenu.Trigger class="nav-trigger">
            Learn
            <NavigationMenu.Icon class="nav-icon" />
          </NavigationMenu.Trigger>
          <NavigationMenu.Content>
            <div class="nav-inline-content">
              <div>
                <h4 class="nav-card-title">{guidesPanel.title}</h4>
                <p class="nav-card-text">{guidesPanel.description}</p>
              </div>
              <ul class="nav-card-list">
                {guideLinks.map((link) => (
                  <li>
                    <NavigationMenu.Link class="nav-card" href={link.href}>
                      <h5 class="nav-card-title">{link.title}</h5>
                      <p class="nav-card-text">{link.description}</p>
                    </NavigationMenu.Link>
                  </li>
                ))}
              </ul>
            </div>
          </NavigationMenu.Content>
        </NavigationMenu.Item>
        <NavigationMenu.Item>
          <NavigationMenu.Link class="nav-trigger" href="#releases">
            Releases
          </NavigationMenu.Link>
        </NavigationMenu.Item>
        <NavigationMenu.Item>
          <NavigationMenu.Link class="nav-trigger" href="https://github.com/mui/base-ui">
            GitHub
          </NavigationMenu.Link>
        </NavigationMenu.Item>
      </NavigationMenu.List>
      <NavigationMenu.Portal>
        <NavigationMenu.Positioner
          class="nav-positioner"
          sideOffset={10}
          collisionPadding={{ top: 5, bottom: 5, left: 20, right: 20 }}
          collisionAvoidance={{ side: 'none' }}
        >
          <NavigationMenu.Popup class="nav-popup">
            <NavigationMenu.Arrow class="arrow" />
            <NavigationMenu.Viewport class="nav-viewport" />
          </NavigationMenu.Popup>
        </NavigationMenu.Positioner>
      </NavigationMenu.Portal>
    </NavigationMenu.Root>
  )
}
