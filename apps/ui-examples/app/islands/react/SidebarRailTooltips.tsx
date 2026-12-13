import * as React from 'react'
import { Sidebar } from '@hamur/ui-react/sidebar'
import { Tooltip } from '@hamur/ui-react/tooltip'
import { play } from './_play'

const ITEMS = [
  { href: '#home', label: 'Home', icon: 'M2.5 7 8 2.5 13.5 7v6.5h-4v-4h-3v4h-4z' },
  { href: '#inbox', label: 'Inbox', icon: 'M2 9.5h3.5l1 2h3l1-2H14M2 9.5 4 3h8l2 6.5V13H2z' },
  { href: '#projects', label: 'Projects', icon: 'M2 4h4.5L8 5.5h6V13H2z' },
]

export default function SidebarRailTooltipsExample() {
  const [open, setOpen] = React.useState(false)
  return (
    <Tooltip.Provider>
      <Sidebar.Root
        className="sidebar sidebar-inline"
        open={open}
        drawerQuery={null}
        shortcut={null}
        {...play('Root', { onOpenChange: setOpen })}
      >
        <Sidebar.Panel className="sidebar-panel" {...play('Panel')}>
          <Sidebar.Content className="sidebar-content" {...play('Content')}>
            <Sidebar.Nav aria-label="Main" {...play('Nav')}>
              <Sidebar.Menu className="sidebar-menu" {...play('Menu')}>
                {ITEMS.map((item, index) => (
                  <Sidebar.MenuItem key={item.href} className="sidebar-item" {...play('MenuItem')}>
                    <Tooltip.Root disabled={open}>
                      <Tooltip.Trigger
                        render={
                          <Sidebar.MenuButton
                            className="sidebar-button"
                            href={item.href}
                            active={index === 0}
                            {...play('MenuButton')}
                          />
                        }
                      >
                        <svg className="sidebar-icon" viewBox="0 0 16 16" aria-hidden="true">
                          <path d={item.icon} />
                        </svg>
                        <Sidebar.MenuLabel className="sidebar-label" {...play('MenuLabel')}>
                          {item.label}
                        </Sidebar.MenuLabel>
                      </Tooltip.Trigger>
                      <Tooltip.Portal>
                        <Tooltip.Positioner side="inline-end" sideOffset={8}>
                          <Tooltip.Popup className="tooltip">{item.label}</Tooltip.Popup>
                        </Tooltip.Positioner>
                      </Tooltip.Portal>
                    </Tooltip.Root>
                  </Sidebar.MenuItem>
                ))}
              </Sidebar.Menu>
            </Sidebar.Nav>
          </Sidebar.Content>
        </Sidebar.Panel>
        <div className="sidebar-main">
          <div className="sidebar-topbar">
            <Sidebar.Trigger className="sidebar-icon-button" {...play('Trigger')}>
              <svg className="sidebar-icon" viewBox="0 0 16 16" aria-hidden="true">
                <path d="M2 3h12v10H2zM6 3v10" />
              </svg>
            </Sidebar.Trigger>
            <span>Home</span>
          </div>
          <p className="muted sidebar-page">
            In the rail each item shows its label as a tooltip on hover and focus; expanded, the
            tooltips are off.
          </p>
        </div>
      </Sidebar.Root>
    </Tooltip.Provider>
  )
}
