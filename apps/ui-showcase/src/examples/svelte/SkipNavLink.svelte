<script lang="ts">
  import { SkipNavLink } from '@hamur/ui-svelte/skip-nav-link'
  import { play } from '../play'

  const stay = (event: MouseEvent) => event.preventDefault()
</script>

<div class="stack">
  <div class="sn-frame">
    <SkipNavLink class="sn-link" targetId="skip-demo-main" {...play('SkipNavLink')}>
      Skip to main content
    </SkipNavLink>
    <header class="sn-header">
      <strong>Acme</strong>
      <nav aria-label="Example site" class="sn-nav">
        <a href="#" onclick={stay}>Home</a>
        <a href="#" onclick={stay}>Pricing</a>
        <a href="#" onclick={stay}>Docs</a>
      </nav>
    </header>

    <section id="skip-demo-main" class="sn-main" aria-labelledby="skip-demo-title">
      <h2 id="skip-demo-title">Dashboard</h2>
      <p class="muted">The first Tab shows the link; Enter moves the focus here.</p>
      <a href="#" onclick={stay}>Open a report</a>
    </section>
  </div>
</div>
