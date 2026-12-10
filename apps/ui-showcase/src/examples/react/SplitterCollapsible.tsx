import * as React from 'react'
import { Splitter } from '@hamur/ui-react/splitter'

const links = ['Inbox', 'Drafts', 'Sent']

export default function SplitterCollapsibleExample() {
  const actions = React.useRef<Splitter.Root.Actions | null>(null)
  const [collapsed, setCollapsed] = React.useState(false)
  return (
    <div className="stack splitter-example">
      <div className="splitter-toolbar">
        <button
          type="button"
          className="button"
          aria-expanded={!collapsed}
          aria-controls="splitter-sidebar"
          onClick={() =>
            collapsed ? actions.current?.expand('sidebar') : actions.current?.collapse('sidebar')
          }
        >
          Sidebar
        </button>
      </div>
      <Splitter.Root
        className="splitter splitter-collapsible"
        actionsRef={actions}
        onValueChange={(value) => setCollapsed(value.sidebar < 30)}
      >
        <Splitter.Panel
          value="sidebar"
          id="splitter-sidebar"
          aria-label="Sidebar"
          defaultSize={35}
          minSize={30}
          collapsible
          collapsedSize={14}
          className="splitter-panel"
        >
          <nav className="splitter-nav" aria-label="Mail">
            {links.map((link) => (
              <a key={link} href={`#${link.toLowerCase()}`} className="splitter-nav-item">
                <span className="splitter-nav-icon" aria-hidden="true" />
                <span className="splitter-nav-label">{link}</span>
              </a>
            ))}
          </nav>
        </Splitter.Panel>
        <Splitter.Separator className="splitter-separator" />
        <Splitter.Panel value="main" aria-label="Main" minSize={40} className="splitter-panel">
          <div className="splitter-pane">
            <p className="splitter-pane-title">Main</p>
            <p className="muted">
              Enter or a double-click on the line collapses the sidebar to a rail.
            </p>
          </div>
        </Splitter.Panel>
      </Splitter.Root>
    </div>
  )
}
