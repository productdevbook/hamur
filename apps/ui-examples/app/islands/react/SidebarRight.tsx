import { Sidebar } from '@hamur/ui-react/sidebar'
import { play } from './_play'

const SECTIONS = [
  { href: '#overview', label: 'Overview' },
  { href: '#install', label: 'Installation' },
  { href: '#usage', label: 'Usage' },
  { href: '#api', label: 'API reference' },
]

export default function SidebarRightExample() {
  return (
    <Sidebar.Root
      className="sidebar"
      side="end"
      collapsedTo="hidden"
      shortcut={null}
      labels={{ sidebar: 'On this page', trigger: 'On this page' }}
      {...play('Root')}
    >
      <Sidebar.Panel className="sidebar-panel" {...play('Panel')}>
        <Sidebar.Header className="sidebar-header" {...play('Header')}>
          <span className="sidebar-text">On this page</span>
          <Sidebar.Close className="sidebar-icon-button sidebar-close" {...play('Close')}>
            <svg className="sidebar-icon" viewBox="0 0 16 16" aria-hidden="true">
              <path d="M4 4l8 8M12 4l-8 8" />
            </svg>
          </Sidebar.Close>
        </Sidebar.Header>
        <Sidebar.Content className="sidebar-content" {...play('Content')}>
          <Sidebar.Nav aria-label="On this page" {...play('Nav')}>
            <Sidebar.Menu className="sidebar-menu" {...play('Menu')}>
              {SECTIONS.map((section, index) => (
                <Sidebar.MenuItem key={section.href} className="sidebar-item" {...play('MenuItem')}>
                  <Sidebar.MenuButton
                    className="sidebar-button"
                    href={section.href}
                    active={index === 0}
                    {...play('MenuButton')}
                  >
                    <Sidebar.MenuLabel className="sidebar-label" {...play('MenuLabel')}>
                      {section.label}
                    </Sidebar.MenuLabel>
                  </Sidebar.MenuButton>
                </Sidebar.MenuItem>
              ))}
            </Sidebar.Menu>
          </Sidebar.Nav>
        </Sidebar.Content>
      </Sidebar.Panel>
      <Sidebar.ResizeHandle className="sidebar-handle" {...play('ResizeHandle')} />
      <div className="sidebar-main">
        <div className="sidebar-topbar">
          <span>Getting started</span>
          <Sidebar.Trigger className="sidebar-icon-button sidebar-topbar-end" {...play('Trigger')}>
            <svg className="sidebar-icon" viewBox="0 0 16 16" aria-hidden="true">
              <path d="M2 3h12v10H2zM10 3v10" />
            </svg>
          </Sidebar.Trigger>
        </div>
        <p className="muted sidebar-page">
          The panel sits on the end side and hides completely when collapsed.
        </p>
      </div>
    </Sidebar.Root>
  )
}
