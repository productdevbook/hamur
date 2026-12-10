import { SkipNavLink } from '@hamur/ui-solid/skip-nav-link'
import { play } from '../play'

const stay = (event: MouseEvent) => event.preventDefault()

export default function SkipNavLinkExample() {
  return (
    <div class="stack">
      <div class="sn-frame">
        <SkipNavLink class="sn-link" targetId="skip-demo-main" {...play('SkipNavLink')}>
          Skip to main content
        </SkipNavLink>
        <header class="sn-header">
          <strong>Acme</strong>
          <nav aria-label="Example site" class="sn-nav">
            <a href="#" onClick={stay}>
              Home
            </a>
            <a href="#" onClick={stay}>
              Pricing
            </a>
            <a href="#" onClick={stay}>
              Docs
            </a>
          </nav>
        </header>
        <section id="skip-demo-main" class="sn-main" aria-labelledby="skip-demo-title">
          <h2 id="skip-demo-title">Dashboard</h2>
          <p class="muted">The first Tab shows the link; Enter moves the focus here.</p>
          <a href="#" onClick={stay}>
            Open a report
          </a>
        </section>
      </div>
    </div>
  )
}
