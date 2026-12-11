import { For } from 'solid-js'
import { NavigationMenu } from '@hamur/ui-solid/navigation-menu'
import { play } from './_play'

const guides = [
  { href: '#quick-start', title: 'Quick start', text: 'Install and build your first part.' },
  { href: '#accessibility', title: 'Accessibility', text: 'How the parts stay accessible.' },
]
const handbook = [
  { href: '#styling', title: 'Styling', text: 'Plain CSS, Tailwind or CSS modules.' },
  { href: '#animation', title: 'Animation', text: 'Transitions on the data attributes.' },
  { href: '#composition', title: 'Composition', text: 'Swap in your own elements.' },
]
const sections = [
  { value: 'guides', label: 'Guides', links: guides },
  { value: 'handbook', label: 'Handbook', links: handbook },
]

export default function NavigationMenuExample() {
  return (
    <NavigationMenu.Root class="nav" {...play('Root')}>
      <NavigationMenu.List class="nav-list" {...play('List')}>
        <For each={sections}>
          {(item) => (
            <NavigationMenu.Item value={item.value} {...play('Item')}>
              <NavigationMenu.Trigger class="nav-trigger" {...play('Trigger')}>
                {item.label}
                <NavigationMenu.Icon class="nav-icon" {...play('Icon')} />
              </NavigationMenu.Trigger>
              <NavigationMenu.Content class="nav-content" {...play('Content')}>
                <For each={item.links}>
                  {(link) => (
                    <NavigationMenu.Link class="nav-link" href={link.href} {...play('Link')}>
                      <span class="nav-link-title">{link.title}</span>
                      <span class="muted">{link.text}</span>
                    </NavigationMenu.Link>
                  )}
                </For>
              </NavigationMenu.Content>
            </NavigationMenu.Item>
          )}
        </For>
        <NavigationMenu.Item {...play('Item')}>
          <NavigationMenu.Link class="nav-trigger" href="#changelog" {...play('Link')}>
            Changelog
          </NavigationMenu.Link>
        </NavigationMenu.Item>
      </NavigationMenu.List>
      <NavigationMenu.Portal {...play('Portal')}>
        <NavigationMenu.Positioner
          class="nav-positioner"
          sideOffset={8}
          collisionPadding={16}
          {...play('Positioner')}
        >
          <NavigationMenu.Popup class="nav-popup" {...play('Popup')}>
            <NavigationMenu.Arrow class="arrow" {...play('Arrow')} />
            <NavigationMenu.Viewport class="nav-viewport" {...play('Viewport')} />
          </NavigationMenu.Popup>
        </NavigationMenu.Positioner>
      </NavigationMenu.Portal>
    </NavigationMenu.Root>
  )
}
