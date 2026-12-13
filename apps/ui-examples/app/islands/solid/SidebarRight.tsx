import { For } from 'solid-js'
import { Sidebar } from '@hamur/ui-solid/sidebar'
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
      class="sidebar"
      side="end"
      collapsedTo="hidden"
      shortcut={null}
      labels={{ sidebar: 'On this page', trigger: 'On this page' }}
      {...play('Root')}
    >
      <Sidebar.Panel class="sidebar-panel" {...play('Panel')}>
        <Sidebar.Header class="sidebar-header" {...play('Header')}>
          <span class="sidebar-text">On this page</span>
          <Sidebar.Close class="sidebar-icon-button sidebar-close" {...play('Close')}>
            <svg class="sidebar-icon" viewBox="0 0 16 16" aria-hidden="true">
              <path d="M4 4l8 8M12 4l-8 8" />
            </svg>
          </Sidebar.Close>
        </Sidebar.Header>
        <Sidebar.Content class="sidebar-content" {...play('Content')}>
          <Sidebar.Nav aria-label="On this page" {...play('Nav')}>
            <Sidebar.Menu class="sidebar-menu" {...play('Menu')}>
              <For each={SECTIONS}>
                {(section, index) => (
                <Sidebar.MenuItem class="sidebar-item" {...play('MenuItem')}>
                  <Sidebar.MenuButton
                    class="sidebar-button"
                    href={section.href}
                    active={index() === 0}
                    {...play('MenuButton')}
                  >
                    <Sidebar.MenuLabel class="sidebar-label" {...play('MenuLabel')}>
                      {section.label}
                    </Sidebar.MenuLabel>
                  </Sidebar.MenuButton>
                </Sidebar.MenuItem>
                )}
              </For>
            </Sidebar.Menu>
          </Sidebar.Nav>
        </Sidebar.Content>
      </Sidebar.Panel>
      <Sidebar.ResizeHandle class="sidebar-handle" {...play('ResizeHandle')} />
      <div class="sidebar-main">
        <div class="sidebar-topbar">
          <span>Getting started</span>
          <Sidebar.Trigger class="sidebar-icon-button sidebar-topbar-end" {...play('Trigger')}>
            <svg class="sidebar-icon" viewBox="0 0 16 16" aria-hidden="true">
              <path d="M2 3h12v10H2zM10 3v10" />
            </svg>
          </Sidebar.Trigger>
        </div>
        <p class="muted sidebar-page">
          The panel sits on the end side and hides completely when collapsed.
        </p>
      </div>
    </Sidebar.Root>
  )
}
