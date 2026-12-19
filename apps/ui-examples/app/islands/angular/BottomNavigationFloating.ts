import { Component } from '@angular/core'
import { BottomNavigation } from '@hamur/ui-angular/bottom-navigation'

@Component({
  selector: 'bottom-navigation-floating-example',
  imports: [BottomNavigation],
  template: `
    <div class="bottom-navigation-phone bottom-navigation-floating">
      <div #page class="bottom-navigation-page" role="region" aria-label="Photos" tabindex="0">
        <h3 class="bottom-navigation-title">Photos</h3>
        @for (text of captions; track text) {
          <p class="bottom-navigation-card">{{ text }}</p>
        }
      </div>
      <nav
        hamurBottomNavigationRoot
        class="bottom-navigation"
        aria-label="Main"
        collapseOnScroll="down"
        [scrollContainer]="page"
      >
        <ul hamurBottomNavigationList class="bottom-navigation-list">
          @for (entry of destinations; track entry.href) {
            <li hamurBottomNavigationItem class="bottom-navigation-item">
              <a
                hamurBottomNavigationLink
                class="bottom-navigation-link"
                [href]="entry.href"
                [active]="entry.active"
              >
                <span hamurBottomNavigationIcon class="bottom-navigation-icon">
                  <svg class="bottom-navigation-svg" viewBox="0 0 16 16" aria-hidden="true">
                    <path [attr.d]="entry.icon" />
                  </svg>
                </span>
                <span hamurBottomNavigationLabel class="bottom-navigation-label">{{
                  entry.label
                }}</span>
              </a>
            </li>
          }
        </ul>
      </nav>
    </div>
  `,
})
export default class Example {
  destinations = [
    { href: '#home', label: 'Home', icon: 'M2.5 7 8 2.5 13.5 7v6.5h-4v-4h-3v4h-4z', active: true },
    {
      href: '#search',
      label: 'Search',
      icon: 'M7 12a5 5 0 1 0 0-10 5 5 0 0 0 0 10zM10.8 10.8 14 14',
      active: false,
    },
    {
      href: '#inbox',
      label: 'Inbox',
      icon: 'M2 9.5h3.5l1 2h3l1-2H14M2 9.5 4 3h8l2 6.5V13H2z',
      active: false,
    },
    {
      href: '#profile',
      label: 'Profile',
      icon: 'M8 7.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5zM2.5 13.5c.5-2.5 2.5-4 5.5-4s5 1.5 5.5 4',
      active: false,
    },
  ]
  captions = [
    'Golden hour over the harbour.',
    'The market opens at seven.',
    'A quiet street after the rain.',
    'Fresh bread from the corner bakery.',
    'The ferry leaves at noon.',
    'Lanterns along the river path.',
    'A window seat with a long view.',
    'Low tide and a clear sky.',
  ]
}
