import { useState } from 'react'
import type { MouseEvent } from 'react'
import { BottomNavigation } from '@hamur/ui-react/bottom-navigation'
import { play } from './_play'

const ICONS = {
  home: 'M2.5 7 8 2.5 13.5 7v6.5h-4v-4h-3v4h-4z',
  search: 'M7 12a5 5 0 1 0 0-10 5 5 0 0 0 0 10zM10.8 10.8 14 14',
  inbox: 'M2 9.5h3.5l1 2h3l1-2H14M2 9.5 4 3h8l2 6.5V13H2z',
  user: 'M8 7.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5zM2.5 13.5c.5-2.5 2.5-4 5.5-4s5 1.5 5.5 4',
}

const PAGES = [
  {
    path: '/home',
    label: 'Home',
    icon: ICONS.home,
    text: 'Three new posts from the people you follow.',
  },
  {
    path: '/search',
    label: 'Search',
    icon: ICONS.search,
    text: 'Type a place, a person or a topic.',
  },
  { path: '/inbox', label: 'Inbox', icon: ICONS.inbox, text: 'Two replies are waiting for you.' },
  {
    path: '/profile',
    label: 'Profile',
    icon: ICONS.user,
    text: 'Your name, photo and account settings.',
  },
]

export default function BottomNavigationRouterExample() {
  const [path, setPath] = useState('/home')
  const page = PAGES.find((entry) => entry.path === path) ?? PAGES[0]

  const go = (event: MouseEvent<HTMLAnchorElement>, next: string) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    event.preventDefault()
    setPath(next)
  }

  return (
    <div className="bottom-navigation-phone">
      <div className="bottom-navigation-page" role="region" aria-label="Page">
        <p className="bottom-navigation-address">{page.path}</p>
        <h3 className="bottom-navigation-title">{page.label}</h3>
        <p className="bottom-navigation-card">{page.text}</p>
      </div>
      <BottomNavigation.Root className="bottom-navigation" aria-label="Main" {...play('Root')}>
        <BottomNavigation.List className="bottom-navigation-list" {...play('List')}>
          {PAGES.map((entry) => (
            <BottomNavigation.Item
              key={entry.path}
              className="bottom-navigation-item"
              {...play('Item')}
            >
              <BottomNavigation.Link
                className="bottom-navigation-link"
                href={entry.path}
                active={entry.path === path}
                onClick={(event) => go(event, entry.path)}
                {...play('Link')}
              >
                <BottomNavigation.Icon className="bottom-navigation-icon" {...play('Icon')}>
                  <svg className="bottom-navigation-svg" viewBox="0 0 16 16" aria-hidden="true">
                    <path d={entry.icon} />
                  </svg>
                </BottomNavigation.Icon>
                <BottomNavigation.Label className="bottom-navigation-label" {...play('Label')}>
                  {entry.label}
                </BottomNavigation.Label>
              </BottomNavigation.Link>
            </BottomNavigation.Item>
          ))}
        </BottomNavigation.List>
      </BottomNavigation.Root>
    </div>
  )
}
