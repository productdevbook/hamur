<script lang="ts">
  import { SkipNavLink } from '@hamur/ui-svelte/skip-nav-link'
  import { play } from './_play'

  const stay = (event: MouseEvent) => event.preventDefault()
</script>

<div class="stack">
  <div class="sn-frame sn-scroll">
    <SkipNavLink class="sn-link" targetId="skip-sticky-main" {...play('SkipNavLink')}>
      Skip to main content
    </SkipNavLink>
    <header class="sn-header sn-sticky">
      <strong>Acme</strong>
      <nav aria-label="Example site" class="sn-nav">
        <a href="#" onclick={stay}>Home</a>
        <a href="#" onclick={stay}>Pricing</a>
        <a href="#" onclick={stay}>Docs</a>
      </nav>
    </header>
    <div class="sn-filler">
      <p class="muted">Announcements, a banner and a long list sit before the content.</p>
      <p class="muted">The header stays on screen while this part scrolls.</p>
      <p class="muted">Without a scroll margin the target would slide under it.</p>
    </div>
    <section id="skip-sticky-main" class="sn-main sn-offset" aria-labelledby="skip-sticky-title">
      <h2 id="skip-sticky-title">Dashboard</h2>
      <p class="muted">scroll-margin-top: 48px keeps this heading below the sticky header.</p>
      <a href="#" onclick={stay}>Open a report</a>
    </section>
  </div>
</div>
