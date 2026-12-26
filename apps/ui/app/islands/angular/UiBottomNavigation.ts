import { Component } from '@angular/core'
import {
  BottomNavigation,
  BottomNavigationList,
  BottomNavigationItem,
  BottomNavigationLink,
  BottomNavigationIcon,
  BottomNavigationLabel,
  BottomNavigationBadge,
} from '@hamur/ui/angular/bottom-navigation/bottom-navigation'

@Component({
  selector: 'ui-bottom-navigation-demo',
  imports: [
    BottomNavigation,
    BottomNavigationList,
    BottomNavigationItem,
    BottomNavigationLink,
    BottomNavigationIcon,
    BottomNavigationLabel,
    BottomNavigationBadge,
  ],
  template: `
    <nav uiBottomNavigation aria-label="Workspace" class="max-w-sm">
      <ul uiBottomNavigationList>
        <li uiBottomNavigationItem>
          <a uiBottomNavigationLink href="/" active>
            <span uiBottomNavigationIcon>
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
                aria-hidden="true"
              >
                <path d="M3 10 12 3l9 7v11H3Z M9 21v-7h6v7"></path>
              </svg>
            </span>
            <span uiBottomNavigationLabel>Home</span>
          </a>
        </li>
        <li uiBottomNavigationItem>
          <a uiBottomNavigationLink href="/docs/introduction">
            <span uiBottomNavigationIcon>
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
                aria-hidden="true"
              >
                <path d="M3 5h18v14H3Z M3 6l9 7 9-7"></path>
              </svg>
            </span>
            <span uiBottomNavigationBadge>3</span>
            <span uiBottomNavigationLabel>Inbox</span>
          </a>
        </li>
        <li uiBottomNavigationItem>
          <a uiBottomNavigationLink href="/components">
            <span uiBottomNavigationIcon>
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
                aria-hidden="true"
              >
                <path d="M16 16l5 5 M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0"></path>
              </svg>
            </span>
            <span uiBottomNavigationLabel>Search</span>
          </a>
        </li>
      </ul>
    </nav>
  `,
})
export default class Example {}
