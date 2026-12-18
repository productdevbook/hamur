import { Component, signal } from '@angular/core'
import { BottomNavigation } from '@hamur/ui-angular/bottom-navigation'
import { Menu } from '@hamur/ui-angular/menu'

@Component({
  selector: 'bottom-navigation-more-example',
  imports: [BottomNavigation, Menu],
  template: `
    <div class="bottom-navigation-phone">
      <div class="bottom-navigation-page" role="region" aria-label="Home feed">
        <h3 class="bottom-navigation-title">Home</h3>
        <p class="bottom-navigation-card">Last opened from More: {{ opened() }}</p>
      </div>
      <nav hamurBottomNavigationRoot class="bottom-navigation" aria-label="Main">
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
          <li hamurBottomNavigationItem class="bottom-navigation-item">
            <ng-container hamurMenuRoot>
              <button hamurMenuTrigger class="bottom-navigation-link bottom-navigation-more">
                <span class="bottom-navigation-icon">
                  <svg class="bottom-navigation-svg" viewBox="0 0 16 16" aria-hidden="true">
                    <circle cx="3.5" cy="8" r="1" />
                    <circle cx="8" cy="8" r="1" />
                    <circle cx="12.5" cy="8" r="1" />
                  </svg>
                </span>
                <span class="bottom-navigation-label">More</span>
              </button>
              <ng-template hamurMenuPortal>
                <div hamurMenuPositioner side="top" align="end" [sideOffset]="8">
                  <div hamurMenuPopup class="menu">
                    @for (name of more; track name) {
                      <div hamurMenuItem class="menu-item" (click)="opened.set(name)">
                        {{ name }}
                      </div>
                    }
                  </div>
                </div>
              </ng-template>
            </ng-container>
          </li>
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
  more = ['Settings', 'Downloads', 'Help']
  opened = signal('nothing yet')
}
