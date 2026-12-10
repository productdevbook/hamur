import { defineIsland } from '@hamur/adapter-html'

export default defineIsland({
  render: () => `<div class="stack">
  <div class="sn-frame">
    <hamur-skip-nav-link target-id="skip-demo-main">
      <a class="sn-link">Skip to main content</a>
    </hamur-skip-nav-link>
    <header class="sn-header">
      <strong>Acme</strong>
      <nav aria-label="Example site" class="sn-nav">
        <a href="#" onclick="event.preventDefault()">Home</a>
        <a href="#" onclick="event.preventDefault()">Pricing</a>
        <a href="#" onclick="event.preventDefault()">Docs</a>
      </nav>
    </header>

    <section id="skip-demo-main" class="sn-main" aria-labelledby="skip-demo-title">
      <h2 id="skip-demo-title">Dashboard</h2>
      <p class="muted">The first Tab shows the link; Enter moves the focus here.</p>
      <a href="#" onclick="event.preventDefault()">Open a report</a>
    </section>
  </div>
</div>`,
  hydrate() {
    void (async () => {
      await import('@hamur/ui-web/skip-nav-link')
    })()
  },
})
