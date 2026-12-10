import { NavigationMenu } from '@hamur/ui-solid/navigation-menu'

const overviewLinks = [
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

const handbookLinks = [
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

export default function NavigationMenuNestedExample() {
  return (
    <NavigationMenu.Root class="nav">
      <NavigationMenu.List class="nav-list">
        <NavigationMenu.Item>
          <NavigationMenu.Trigger class="nav-trigger">
            Overview
            <NavigationMenu.Icon class="nav-icon" />
          </NavigationMenu.Trigger>
          <NavigationMenu.Content>
            <ul class="nav-card-list wide">
              {overviewLinks.map((item) => (
                <li>
                  <NavigationMenu.Link class="nav-card" href={item.href}>
                    <h3 class="nav-card-title">{item.title}</h3>
                    <p class="nav-card-text">{item.description}</p>
                  </NavigationMenu.Link>
                </li>
              ))}
              <li>
                <NavigationMenu.Root orientation="vertical">
                  <NavigationMenu.List class="nav-inline-list">
                    <NavigationMenu.Item>
                      <NavigationMenu.Trigger class="nav-card">
                        <span class="nav-card-title">Handbook</span>
                        <span class="nav-card-text">How to use Base UI effectively.</span>
                        <NavigationMenu.Icon class="nav-icon" />
                      </NavigationMenu.Trigger>
                      <NavigationMenu.Content>
                        <ul class="nav-card-list narrow">
                          {handbookLinks.map((item) => (
                            <li>
                              <NavigationMenu.Link class="nav-card" href={item.href}>
                                <h3 class="nav-card-title">{item.title}</h3>
                                <p class="nav-card-text">{item.description}</p>
                              </NavigationMenu.Link>
                            </li>
                          ))}
                        </ul>
                      </NavigationMenu.Content>
                    </NavigationMenu.Item>
                  </NavigationMenu.List>
                  <NavigationMenu.Portal>
                    <NavigationMenu.Positioner
                      class="nav-positioner"
                      sideOffset={8}
                      alignOffset={-8}
                      align="end"
                      side="right"
                    >
                      <NavigationMenu.Popup class="nav-popup">
                        <NavigationMenu.Viewport class="nav-viewport" />
                      </NavigationMenu.Popup>
                    </NavigationMenu.Positioner>
                  </NavigationMenu.Portal>
                </NavigationMenu.Root>
              </li>
            </ul>
          </NavigationMenu.Content>
        </NavigationMenu.Item>
      </NavigationMenu.List>
      <NavigationMenu.Portal>
        <NavigationMenu.Positioner
          class="nav-positioner"
          sideOffset={10}
          collisionPadding={{ top: 5, bottom: 5, left: 20, right: 20 }}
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
