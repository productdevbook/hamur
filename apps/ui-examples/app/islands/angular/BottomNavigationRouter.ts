import { Component, computed, signal } from '@angular/core'
import { BottomNavigation } from '@hamur/ui-angular/bottom-navigation'

@Component({
  selector: 'bottom-navigation-router-example',
  imports: [BottomNavigation],
  template: `
    <div class="bottom-navigation-phone">
      <div class="bottom-navigation-page" role="region" aria-label="Page">
        <p class="bottom-navigation-address">{{ page().path }}</p>
        <h3 class="bottom-navigation-title">{{ page().label }}</h3>
        <p class="bottom-navigation-card">{{ page().text }}</p>
      </div>
      <nav hamurBottomNavigationRoot class="bottom-navigation" aria-label="Main">
        <ul hamurBottomNavigationList class="bottom-navigation-list">
          @for (entry of pages; track entry.path) {
            <li hamurBottomNavigationItem class="bottom-navigation-item">
              <a
                hamurBottomNavigationLink
                class="bottom-navigation-link"
                [href]="entry.path"
                [active]="entry.path === path()"
                (click)="go($event, entry.path)"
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
  pages = [
    {
      path: '/home',
      label: 'Home',
      icon: 'M2.5 7 8 2.5 13.5 7v6.5h-4v-4h-3v4h-4z',
      text: 'Three new posts from the people you follow.',
    },
    {
      path: '/search',
      label: 'Search',
      icon: 'M7 12a5 5 0 1 0 0-10 5 5 0 0 0 0 10zM10.8 10.8 14 14',
      text: 'Type a place, a person or a topic.',
    },
    {
      path: '/inbox',
      label: 'Inbox',
      icon: 'M2 9.5h3.5l1 2h3l1-2H14M2 9.5 4 3h8l2 6.5V13H2z',
      text: 'Two replies are waiting for you.',
    },
    {
      path: '/profile',
      label: 'Profile',
      icon: 'M8 7.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5zM2.5 13.5c.5-2.5 2.5-4 5.5-4s5 1.5 5.5 4',
      text: 'Your name, photo and account settings.',
    },
  ]
  path = signal('/home')
  page = computed(() => this.pages.find((entry) => entry.path === this.path()) ?? this.pages[0])

  go(event: MouseEvent, next: string) {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    event.preventDefault()
    this.path.set(next)
  }
}
