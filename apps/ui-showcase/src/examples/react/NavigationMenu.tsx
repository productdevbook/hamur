import { NavigationMenu } from '@hamur/ui-react/navigation-menu'
import { play } from '../play'

const guides = [
  { href: '#quick-start', title: 'Quick start', text: 'Install and build your first part.' },
  { href: '#accessibility', title: 'Accessibility', text: 'How the parts stay accessible.' },
]
const handbook = [
  { href: '#styling', title: 'Styling', text: 'Plain CSS, Tailwind or CSS modules.' },
  { href: '#animation', title: 'Animation', text: 'Transitions on the data attributes.' },
  { href: '#composition', title: 'Composition', text: 'Swap in your own elements.' },
]

export default function NavigationMenuExample() {
  return (
    <NavigationMenu.Root className="nav" {...play('Root')}>
      <NavigationMenu.List className="nav-list" {...play('List')}>
        {[
          { value: 'guides', label: 'Guides', links: guides },
          { value: 'handbook', label: 'Handbook', links: handbook },
        ].map((item) => (
          <NavigationMenu.Item key={item.value} value={item.value} {...play('Item')}>
            <NavigationMenu.Trigger className="nav-trigger" {...play('Trigger')}>
              {item.label}
              <NavigationMenu.Icon className="nav-icon" {...play('Icon')} />
            </NavigationMenu.Trigger>
            <NavigationMenu.Content className="nav-content" {...play('Content')}>
              {item.links.map((link) => (
                <NavigationMenu.Link
                  key={link.href}
                  className="nav-link"
                  href={link.href}
                  {...play('Link')}
                >
                  <span className="nav-link-title">{link.title}</span>
                  <span className="muted">{link.text}</span>
                </NavigationMenu.Link>
              ))}
            </NavigationMenu.Content>
          </NavigationMenu.Item>
        ))}
        <NavigationMenu.Item {...play('Item')}>
          <NavigationMenu.Link className="nav-trigger" href="#changelog" {...play('Link')}>
            Changelog
          </NavigationMenu.Link>
        </NavigationMenu.Item>
      </NavigationMenu.List>
      <NavigationMenu.Portal {...play('Portal')}>
        <NavigationMenu.Positioner
          className="nav-positioner"
          sideOffset={8}
          collisionPadding={16}
          {...play('Positioner')}
        >
          <NavigationMenu.Popup className="nav-popup" {...play('Popup')}>
            <NavigationMenu.Arrow className="arrow" {...play('Arrow')} />
            <NavigationMenu.Viewport className="nav-viewport" {...play('Viewport')} />
          </NavigationMenu.Popup>
        </NavigationMenu.Positioner>
      </NavigationMenu.Portal>
    </NavigationMenu.Root>
  )
}
