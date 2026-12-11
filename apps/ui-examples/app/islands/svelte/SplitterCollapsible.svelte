<script lang="ts">
  import { Splitter, type SplitterRootActions } from '@hamur/ui-svelte/splitter'

  const links = ['Inbox', 'Drafts', 'Sent']
  const actions: { current: SplitterRootActions | null } = { current: null }
  let collapsed = $state(false)
  function toggle() {
    if (collapsed) actions.current?.expand('sidebar')
    else actions.current?.collapse('sidebar')
  }
</script>

<div class="stack splitter-example">
  <div class="splitter-toolbar">
    <button
      type="button"
      class="button"
      aria-expanded={!collapsed}
      aria-controls="splitter-sidebar"
      onclick={toggle}
    >
      Sidebar
    </button>
  </div>
  <Splitter.Root
    class="splitter splitter-collapsible"
    actionsRef={actions}
    onValueChange={(value) => (collapsed = value.sidebar < 30)}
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
        {#each links as link (link)}
          <a href={`#${link.toLowerCase()}`} class="splitter-nav-item">
            <span class="splitter-nav-icon" aria-hidden="true"></span>
            <span class="splitter-nav-label">{link}</span>
          </a>
        {/each}
      </nav>
    </Splitter.Panel>
    <Splitter.Separator class="splitter-separator" />
    <Splitter.Panel value="main" aria-label="Main" minSize={40} class="splitter-panel">
      <div class="splitter-pane">
        <p class="splitter-pane-title">Main</p>
        <p class="muted">Enter or a double-click on the line collapses the sidebar to a rail.</p>
      </div>
    </Splitter.Panel>
  </Splitter.Root>
</div>
