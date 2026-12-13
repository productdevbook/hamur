import { Sidebar } from '@hamur/ui-react/sidebar'
import { play } from './_play'

function Icon(props: { d: string }) {
  return (
    <svg className="sidebar-icon" viewBox="0 0 16 16" aria-hidden="true">
      <path d={props.d} />
    </svg>
  )
}

const ICONS = {
  panel: 'M2 3h12v10H2zM6 3v10',
  close: 'M4 4l8 8M12 4l-8 8',
  home: 'M2.5 7 8 2.5 13.5 7v6.5h-4v-4h-3v4h-4z',
  inbox: 'M2 9.5h3.5l1 2h3l1-2H14M2 9.5 4 3h8l2 6.5V13H2z',
  folder: 'M2 4h4.5L8 5.5h6V13H2z',
  users: 'M6 7.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5zM1.5 13.5c.5-2.5 2.3-4 4.5-4s4 1.5 4.5 4',
  gear: 'M8 10.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5zM8 1.5v2M8 12.5v2M1.5 8h2M12.5 8h2',
  plus: 'M8 3v10M3 8h10',
  more: 'M3.5 8h.01M8 8h.01M12.5 8h.01',
  chevron: 'M4 6l4 4 4-4',
}

export default function SidebarExample() {
  return (
    <Sidebar.Root className="sidebar" {...play('Root')}>
      <Sidebar.SwipeArea className="sidebar-swipe-area" {...play('SwipeArea')} />
      <Sidebar.Panel className="sidebar-panel" {...play('Panel')}>
        <Sidebar.Header className="sidebar-header" {...play('Header')}>
          <span className="sidebar-logo" aria-hidden="true">
            A
          </span>
          <span className="sidebar-text">Acme Inc.</span>
          <Sidebar.Close className="sidebar-icon-button sidebar-close" {...play('Close')}>
            <Icon d={ICONS.close} />
          </Sidebar.Close>
        </Sidebar.Header>
        <Sidebar.Content className="sidebar-content" {...play('Content')}>
          <Sidebar.Nav aria-label="Main" {...play('Nav')}>
            <Sidebar.Group className="sidebar-group" {...play('Group')}>
              <Sidebar.GroupLabel className="sidebar-group-label" {...play('GroupLabel')}>
                Platform
              </Sidebar.GroupLabel>
              <Sidebar.GroupAction
                className="sidebar-icon-button sidebar-group-action"
                aria-label="New project"
                {...play('GroupAction')}
              >
                <Icon d={ICONS.plus} />
              </Sidebar.GroupAction>
              <Sidebar.GroupContent className="sidebar-group-content" {...play('GroupContent')}>
                <Sidebar.Menu className="sidebar-menu" {...play('Menu')}>
                  <Sidebar.MenuItem className="sidebar-item" {...play('MenuItem')}>
                    <Sidebar.MenuButton
                      className="sidebar-button"
                      href="#dashboard"
                      active
                      {...play('MenuButton')}
                    >
                      <Icon d={ICONS.home} />
                      <Sidebar.MenuLabel className="sidebar-label" {...play('MenuLabel')}>
                        Dashboard
                      </Sidebar.MenuLabel>
                    </Sidebar.MenuButton>
                  </Sidebar.MenuItem>
                  <Sidebar.MenuItem className="sidebar-item" {...play('MenuItem')}>
                    <Sidebar.MenuButton className="sidebar-button" href="#inbox" {...play('MenuButton')}>
                      <Icon d={ICONS.inbox} />
                      <Sidebar.MenuLabel className="sidebar-label" {...play('MenuLabel')}>
                        Inbox
                      </Sidebar.MenuLabel>
                    </Sidebar.MenuButton>
                    <Sidebar.MenuBadge className="sidebar-badge" {...play('MenuBadge')}>
                      4
                    </Sidebar.MenuBadge>
                    <Sidebar.MenuAction
                      className="sidebar-icon-button sidebar-action"
                      aria-label="Inbox options"
                      {...play('MenuAction')}
                    >
                      <Icon d={ICONS.more} />
                    </Sidebar.MenuAction>
                  </Sidebar.MenuItem>
                  <Sidebar.MenuItem className="sidebar-item" {...play('MenuItem')}>
                    <Sidebar.SubmenuTrigger className="sidebar-button" {...play('SubmenuTrigger')}>
                      <Icon d={ICONS.folder} />
                      <Sidebar.MenuLabel className="sidebar-label" {...play('MenuLabel')}>
                        Projects
                      </Sidebar.MenuLabel>
                      <Icon d={ICONS.chevron} />
                    </Sidebar.SubmenuTrigger>
                    <Sidebar.Submenu className="sidebar-submenu" {...play('Submenu')}>
                      <div className="sidebar-flyout-title">Projects</div>
                      <Sidebar.Menu className="sidebar-menu" {...play('Menu')}>
                        <Sidebar.MenuItem className="sidebar-item" {...play('MenuItem')}>
                          <Sidebar.MenuButton
                            className="sidebar-button"
                            href="#website"
                            {...play('MenuButton')}
                          >
                            <Sidebar.MenuLabel className="sidebar-label" {...play('MenuLabel')}>
                              Website
                            </Sidebar.MenuLabel>
                          </Sidebar.MenuButton>
                        </Sidebar.MenuItem>
                        <Sidebar.MenuItem className="sidebar-item" {...play('MenuItem')}>
                          <Sidebar.MenuButton
                            className="sidebar-button"
                            href="#mobile-app"
                            {...play('MenuButton')}
                          >
                            <Sidebar.MenuLabel className="sidebar-label" {...play('MenuLabel')}>
                              Mobile app
                            </Sidebar.MenuLabel>
                          </Sidebar.MenuButton>
                        </Sidebar.MenuItem>
                      </Sidebar.Menu>
                    </Sidebar.Submenu>
                  </Sidebar.MenuItem>
                </Sidebar.Menu>
              </Sidebar.GroupContent>
            </Sidebar.Group>
            <Sidebar.Group className="sidebar-group" {...play('Group')}>
              <Sidebar.GroupLabel className="sidebar-group-label" {...play('GroupLabel')}>
                Workspace
              </Sidebar.GroupLabel>
              <Sidebar.GroupTrigger
                className="sidebar-icon-button sidebar-group-trigger"
                aria-label="Workspace"
                {...play('GroupTrigger')}
              >
                <Icon d={ICONS.chevron} />
              </Sidebar.GroupTrigger>
              <Sidebar.GroupContent className="sidebar-group-content" {...play('GroupContent')}>
                <Sidebar.Menu className="sidebar-menu" {...play('Menu')}>
                  <Sidebar.MenuItem className="sidebar-item" {...play('MenuItem')}>
                    <Sidebar.MenuButton className="sidebar-button" href="#members" {...play('MenuButton')}>
                      <Icon d={ICONS.users} />
                      <Sidebar.MenuLabel className="sidebar-label" {...play('MenuLabel')}>
                        Members
                      </Sidebar.MenuLabel>
                    </Sidebar.MenuButton>
                  </Sidebar.MenuItem>
                  <Sidebar.MenuItem className="sidebar-item" {...play('MenuItem')}>
                    <Sidebar.MenuButton className="sidebar-button" href="#settings" {...play('MenuButton')}>
                      <Icon d={ICONS.gear} />
                      <Sidebar.MenuLabel className="sidebar-label" {...play('MenuLabel')}>
                        Settings
                      </Sidebar.MenuLabel>
                    </Sidebar.MenuButton>
                  </Sidebar.MenuItem>
                </Sidebar.Menu>
              </Sidebar.GroupContent>
            </Sidebar.Group>
          </Sidebar.Nav>
        </Sidebar.Content>
        <Sidebar.Footer className="sidebar-footer" {...play('Footer')}>
          <span className="sidebar-avatar" aria-hidden="true">
            AL
          </span>
          <span className="sidebar-text">Ada Lovelace</span>
        </Sidebar.Footer>
      </Sidebar.Panel>
      <Sidebar.ResizeHandle className="sidebar-handle" {...play('ResizeHandle')} />
      <div className="sidebar-main">
        <div className="sidebar-topbar">
          <Sidebar.Trigger className="sidebar-icon-button" {...play('Trigger')}>
            <Icon d={ICONS.panel} />
          </Sidebar.Trigger>
          <span>Dashboard</span>
        </div>
        <p className="muted sidebar-page">
          Collapse the sidebar to its rail with the button or Ctrl+B (⌘B on a Mac), drag or arrow
          its edge to resize it; on a narrow screen it is a drawer.
        </p>
      </div>
    </Sidebar.Root>
  )
}
