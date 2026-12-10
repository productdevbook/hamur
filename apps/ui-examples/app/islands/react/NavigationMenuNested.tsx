import { NavigationMenu } from '@hamur/ui-react/navigation-menu'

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
    <NavigationMenu.Root className="nav">
      <NavigationMenu.List className="nav-list">
        <NavigationMenu.Item>
          <NavigationMenu.Trigger className="nav-trigger">
            Overview
            <NavigationMenu.Icon className="nav-icon" />
          </NavigationMenu.Trigger>
          <NavigationMenu.Content>
            <ul className="nav-card-list wide">
              {overviewLinks.map((item) => (
                <li key={item.href}>
                  <NavigationMenu.Link className="nav-card" href={item.href}>
                    <h3 className="nav-card-title">{item.title}</h3>
                    <p className="nav-card-text">{item.description}</p>
                  </NavigationMenu.Link>
                </li>
              ))}
              <li>
                <NavigationMenu.Root orientation="vertical">
                  <NavigationMenu.List className="nav-inline-list">
                    <NavigationMenu.Item>
                      <NavigationMenu.Trigger className="nav-card">
                        <span className="nav-card-title">Handbook</span>
                        <span className="nav-card-text">How to use Base UI effectively.</span>
                        <NavigationMenu.Icon className="nav-icon" />
                      </NavigationMenu.Trigger>
                      <NavigationMenu.Content>
                        <ul className="nav-card-list narrow">
                          {handbookLinks.map((item) => (
                            <li key={item.href}>
                              <NavigationMenu.Link className="nav-card" href={item.href}>
                                <h3 className="nav-card-title">{item.title}</h3>
                                <p className="nav-card-text">{item.description}</p>
                              </NavigationMenu.Link>
                            </li>
                          ))}
                        </ul>
                      </NavigationMenu.Content>
                    </NavigationMenu.Item>
                  </NavigationMenu.List>
                  <NavigationMenu.Portal>
                    <NavigationMenu.Positioner
                      className="nav-positioner"
                      sideOffset={8}
                      alignOffset={-8}
                      align="end"
                      side="right"
                    >
                      <NavigationMenu.Popup className="nav-popup">
                        <NavigationMenu.Viewport className="nav-viewport" />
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
          className="nav-positioner"
          sideOffset={10}
          collisionPadding={{ top: 5, bottom: 5, left: 20, right: 20 }}
        >
          <NavigationMenu.Popup className="nav-popup">
            <NavigationMenu.Arrow className="arrow" />
            <NavigationMenu.Viewport className="nav-viewport" />
          </NavigationMenu.Popup>
        </NavigationMenu.Positioner>
      </NavigationMenu.Portal>
    </NavigationMenu.Root>
  )
}
