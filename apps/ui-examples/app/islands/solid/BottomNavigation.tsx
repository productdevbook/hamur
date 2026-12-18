import { For } from 'solid-js'
import { BottomNavigation } from '@hamur/ui-solid/bottom-navigation'
import { play } from './_play'

const ICONS = {
  home: 'M2.5 7 8 2.5 13.5 7v6.5h-4v-4h-3v4h-4z',
  search: 'M7 12a5 5 0 1 0 0-10 5 5 0 0 0 0 10zM10.8 10.8 14 14',
  inbox: 'M2 9.5h3.5l1 2h3l1-2H14M2 9.5 4 3h8l2 6.5V13H2z',
  user: 'M8 7.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5zM2.5 13.5c.5-2.5 2.5-4 5.5-4s5 1.5 5.5 4',
}

function Icon(props: { d: string }) {
  return (
    <svg class="bottom-navigation-svg" viewBox="0 0 16 16" aria-hidden="true">
      <path d={props.d} />
    </svg>
  )
}

const CARDS = [
  'A photo from the lake, soft light before the rain.',
  'Two new replies on your trip plan.',
  'The weekly summary is ready to read.',
  'A reminder: the museum closes at six.',
  'Three places saved near the station.',
  'A note from the team about next week.',
  'Your order left the warehouse this morning.',
  'The playlist for the long drive is updated.',
]

export default function BottomNavigationExample() {
  let page: HTMLDivElement | null = null
  return (
    <div class="bottom-navigation-phone">
      <div
        ref={(element) => (page = element)}
        class="bottom-navigation-page"
        role="region"
        aria-label="Home feed"
        tabIndex={0}
      >
        <h3 class="bottom-navigation-title">Home</h3>
        <For each={CARDS}>{(text) => <p class="bottom-navigation-card">{text}</p>}</For>
      </div>
      <BottomNavigation.Root
        class="bottom-navigation"
        aria-label="Main"
        collapseOnScroll="down"
        scrollContainer={() => page}
        {...play('Root')}
      >
        <BottomNavigation.List class="bottom-navigation-list" {...play('List')}>
          <BottomNavigation.Item class="bottom-navigation-item" {...play('Item')}>
            <BottomNavigation.Link
              class="bottom-navigation-link"
              href="#home"
              active
              {...play('Link')}
            >
              <BottomNavigation.Icon class="bottom-navigation-icon" {...play('Icon')}>
                <Icon d={ICONS.home} />
              </BottomNavigation.Icon>
              <BottomNavigation.Label class="bottom-navigation-label" {...play('Label')}>
                Home
              </BottomNavigation.Label>
            </BottomNavigation.Link>
          </BottomNavigation.Item>
          <BottomNavigation.Item class="bottom-navigation-item" {...play('Item')}>
            <BottomNavigation.Link class="bottom-navigation-link" href="#search" {...play('Link')}>
              <BottomNavigation.Icon class="bottom-navigation-icon" {...play('Icon')}>
                <Icon d={ICONS.search} />
              </BottomNavigation.Icon>
              <BottomNavigation.Label class="bottom-navigation-label" {...play('Label')}>
                Search
              </BottomNavigation.Label>
            </BottomNavigation.Link>
          </BottomNavigation.Item>
          <BottomNavigation.Item class="bottom-navigation-item" {...play('Item')}>
            <BottomNavigation.Link class="bottom-navigation-link" href="#inbox" {...play('Link')}>
              <BottomNavigation.Icon class="bottom-navigation-icon" {...play('Icon')}>
                <Icon d={ICONS.inbox} />
              </BottomNavigation.Icon>
              <BottomNavigation.Label class="bottom-navigation-label" {...play('Label')}>
                Inbox
              </BottomNavigation.Label>
              <BottomNavigation.Badge class="bottom-navigation-badge" {...play('Badge')}>
                3
              </BottomNavigation.Badge>
            </BottomNavigation.Link>
          </BottomNavigation.Item>
          <BottomNavigation.Item class="bottom-navigation-item" {...play('Item')}>
            <BottomNavigation.Link class="bottom-navigation-link" href="#account" {...play('Link')}>
              <BottomNavigation.Icon class="bottom-navigation-icon" {...play('Icon')}>
                <Icon d={ICONS.user} />
              </BottomNavigation.Icon>
              <BottomNavigation.Label class="bottom-navigation-label" {...play('Label')}>
                Profile
              </BottomNavigation.Label>
            </BottomNavigation.Link>
          </BottomNavigation.Item>
        </BottomNavigation.List>
      </BottomNavigation.Root>
      <section class="bottom-navigation-accessory" aria-label="Now playing">
        <span class="bottom-navigation-accessory-text">Morning drive</span>
        <button type="button" class="bottom-navigation-accessory-button" aria-label="Pause">
          <svg class="bottom-navigation-svg" viewBox="0 0 16 16" aria-hidden="true">
            <path d="M5 3v10M11 3v10" />
          </svg>
        </button>
      </section>
    </div>
  )
}
