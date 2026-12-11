import { createSignal, For } from 'solid-js'
import { Splitter, type SplitterRootActions } from '@hamur/ui-solid/splitter'

const links = ['Inbox', 'Drafts', 'Sent']

export default function SplitterCollapsibleExample() {
  const actions: { current: SplitterRootActions | null } = { current: null }
  const [collapsed, setCollapsed] = createSignal(false)
  return (
    <div class="stack splitter-example">
      <div class="splitter-toolbar">
        <button
          type="button"
          class="button"
          aria-expanded={collapsed() ? 'false' : 'true'}
          aria-controls="splitter-sidebar"
          onClick={() =>
            collapsed() ? actions.current?.expand('sidebar') : actions.current?.collapse('sidebar')
          }
        >
          Sidebar
        </button>
      </div>
      <Splitter.Root
        class="splitter splitter-collapsible"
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
          class="splitter-panel"
        >
          <nav class="splitter-nav" aria-label="Mail">
            <For each={links}>
              {(link) => (
                <a href={`#${link.toLowerCase()}`} class="splitter-nav-item">
                  <span class="splitter-nav-icon" aria-hidden="true" />
                  <span class="splitter-nav-label">{link}</span>
                </a>
              )}
            </For>
          </nav>
        </Splitter.Panel>
        <Splitter.Separator class="splitter-separator" />
        <Splitter.Panel value="main" aria-label="Main" minSize={40} class="splitter-panel">
          <div class="splitter-pane">
            <p class="splitter-pane-title">Main</p>
            <p class="muted">
              Enter or a double-click on the line collapses the sidebar to a rail.
            </p>
          </div>
        </Splitter.Panel>
      </Splitter.Root>
    </div>
  )
}
