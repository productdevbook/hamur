import {
  BottomNavigation,
  BottomNavigationList,
  BottomNavigationItem,
  BottomNavigationLink,
  BottomNavigationIcon,
  BottomNavigationLabel,
  BottomNavigationBadge,
} from '@hamur/ui/react/bottom-navigation'

export default function BottomNavigationDemo() {
  return (
    <BottomNavigation aria-label="Workspace" className="max-w-sm">
      <BottomNavigationList>
        <BottomNavigationItem>
          <BottomNavigationLink href="/" active>
            <BottomNavigationIcon>
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                aria-hidden="true"
              >
                <path d="M3 10 12 3l9 7v11H3Z M9 21v-7h6v7"></path>
              </svg>
            </BottomNavigationIcon>
            <BottomNavigationLabel>Home</BottomNavigationLabel>
          </BottomNavigationLink>
        </BottomNavigationItem>
        <BottomNavigationItem>
          <BottomNavigationLink href="/docs/introduction">
            <BottomNavigationIcon>
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                aria-hidden="true"
              >
                <path d="M3 5h18v14H3Z M3 6l9 7 9-7"></path>
              </svg>
            </BottomNavigationIcon>
            <BottomNavigationBadge>3</BottomNavigationBadge>
            <BottomNavigationLabel>Inbox</BottomNavigationLabel>
          </BottomNavigationLink>
        </BottomNavigationItem>
        <BottomNavigationItem>
          <BottomNavigationLink href="/components">
            <BottomNavigationIcon>
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                aria-hidden="true"
              >
                <path d="M16 16l5 5 M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0"></path>
              </svg>
            </BottomNavigationIcon>
            <BottomNavigationLabel>Search</BottomNavigationLabel>
          </BottomNavigationLink>
        </BottomNavigationItem>
      </BottomNavigationList>
    </BottomNavigation>
  )
}
