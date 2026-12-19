import { createSignal, For } from 'solid-js'
import { BottomNavigation } from '@hamur/ui-solid/bottom-navigation'
import { Menu } from '@hamur/ui-solid/menu'
import { play } from './_play'

const ICONS = {
  home: 'M2.5 7 8 2.5 13.5 7v6.5h-4v-4h-3v4h-4z',
  search: 'M7 12a5 5 0 1 0 0-10 5 5 0 0 0 0 10zM10.8 10.8 14 14',
  inbox: 'M2 9.5h3.5l1 2h3l1-2H14M2 9.5 4 3h8l2 6.5V13H2z',
  user: 'M8 7.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5zM2.5 13.5c.5-2.5 2.5-4 5.5-4s5 1.5 5.5 4',
}

const MORE = ['Settings', 'Downloads', 'Help']

const DESTINATIONS = [
  { href: '#home', label: 'Home', icon: ICONS.home, active: true },
  { href: '#search', label: 'Search', icon: ICONS.search, active: false },
  { href: '#inbox', label: 'Inbox', icon: ICONS.inbox, active: false },
  { href: '#profile', label: 'Profile', icon: ICONS.user, active: false },
]

export default function BottomNavigationMoreExample() {
  const [opened, setOpened] = createSignal('nothing yet')
  return (
    <div class="bottom-navigation-phone">
      <div class="bottom-navigation-page" role="region" aria-label="Home feed">
        <h3 class="bottom-navigation-title">Home</h3>
        <p class="bottom-navigation-card">Last opened from More: {opened()}</p>
      </div>
      <BottomNavigation.Root class="bottom-navigation" aria-label="Main" {...play('Root')}>
        <BottomNavigation.List class="bottom-navigation-list" {...play('List')}>
          <For each={DESTINATIONS}>
            {(entry) => (
              <BottomNavigation.Item class="bottom-navigation-item" {...play('Item')}>
                <BottomNavigation.Link
                  class="bottom-navigation-link"
                  href={entry.href}
                  active={entry.active}
                  {...play('Link')}
                >
                  <BottomNavigation.Icon class="bottom-navigation-icon" {...play('Icon')}>
                    <svg class="bottom-navigation-svg" viewBox="0 0 16 16" aria-hidden="true">
                      <path d={entry.icon} />
                    </svg>
                  </BottomNavigation.Icon>
                  <BottomNavigation.Label class="bottom-navigation-label" {...play('Label')}>
                    {entry.label}
                  </BottomNavigation.Label>
                </BottomNavigation.Link>
              </BottomNavigation.Item>
            )}
          </For>
          <BottomNavigation.Item class="bottom-navigation-item" {...play('Item')}>
            <Menu.Root>
              <Menu.Trigger class="bottom-navigation-link bottom-navigation-more">
                <span class="bottom-navigation-icon">
                  <svg class="bottom-navigation-svg" viewBox="0 0 16 16" aria-hidden="true">
                    <circle cx="3.5" cy="8" r="1" />
                    <circle cx="8" cy="8" r="1" />
                    <circle cx="12.5" cy="8" r="1" />
                  </svg>
                </span>
                <span class="bottom-navigation-label">More</span>
              </Menu.Trigger>
              <Menu.Portal>
                <Menu.Positioner side="top" align="end" sideOffset={8}>
                  <Menu.Popup class="menu">
                    <For each={MORE}>
                      {(name) => (
                        <Menu.Item class="menu-item" onClick={() => setOpened(name)}>
                          {name}
                        </Menu.Item>
                      )}
                    </For>
                  </Menu.Popup>
                </Menu.Positioner>
              </Menu.Portal>
            </Menu.Root>
          </BottomNavigation.Item>
        </BottomNavigation.List>
      </BottomNavigation.Root>
    </div>
  )
}
