import { useState } from 'react'
import { BottomNavigation } from '@hamur/ui-react/bottom-navigation'
import { play } from './_play'

const ICONS = {
  home: 'M2.5 7 8 2.5 13.5 7v6.5h-4v-4h-3v4h-4z',
  search: 'M7 12a5 5 0 1 0 0-10 5 5 0 0 0 0 10zM10.8 10.8 14 14',
  inbox: 'M2 9.5h3.5l1 2h3l1-2H14M2 9.5 4 3h8l2 6.5V13H2z',
  user: 'M8 7.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5zM2.5 13.5c.5-2.5 2.5-4 5.5-4s5 1.5 5.5 4',
}

const DESTINATIONS = [
  { href: '#home', label: 'Home', icon: ICONS.home, active: true },
  { href: '#search', label: 'Search', icon: ICONS.search, active: false },
  { href: '#inbox', label: 'Inbox', icon: ICONS.inbox, active: false },
  { href: '#profile', label: 'Profile', icon: ICONS.user, active: false },
]

const CAPTIONS = [
  'Golden hour over the harbour.',
  'The market opens at seven.',
  'A quiet street after the rain.',
  'Fresh bread from the corner bakery.',
  'The ferry leaves at noon.',
  'Lanterns along the river path.',
  'A window seat with a long view.',
  'Low tide and a clear sky.',
]

export default function BottomNavigationFloatingExample() {
  const [page, setPage] = useState<HTMLDivElement | null>(null)
  return (
    <div className="bottom-navigation-phone bottom-navigation-floating">
      <div
        ref={setPage}
        className="bottom-navigation-page"
        role="region"
        aria-label="Photos"
        tabIndex={0}
      >
        <h3 className="bottom-navigation-title">Photos</h3>
        {CAPTIONS.map((text) => (
          <p key={text} className="bottom-navigation-card">
            {text}
          </p>
        ))}
      </div>
      <BottomNavigation.Root
        className="bottom-navigation"
        aria-label="Main"
        collapseOnScroll="down"
        scrollContainer={page}
        {...play('Root')}
      >
        <BottomNavigation.List className="bottom-navigation-list" {...play('List')}>
          {DESTINATIONS.map((entry) => (
            <BottomNavigation.Item
              key={entry.href}
              className="bottom-navigation-item"
              {...play('Item')}
            >
              <BottomNavigation.Link
                className="bottom-navigation-link"
                href={entry.href}
                active={entry.active}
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
