import type { MouseEvent } from 'react'
import { SkipNavLink } from '@hamur/ui-react/skip-nav-link'
import { play } from './_play'

const stay = (event: MouseEvent) => event.preventDefault()

export default function SkipNavLinkExample() {
  return (
    <div className="stack">
      <div className="sn-frame">
        <SkipNavLink className="sn-link" targetId="skip-demo-main" {...play('SkipNavLink')}>
          Skip to main content
        </SkipNavLink>
        <header className="sn-header">
          <strong>Acme</strong>
          <nav aria-label="Example site" className="sn-nav">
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
        <section id="skip-demo-main" className="sn-main" aria-labelledby="skip-demo-title">
          <h2 id="skip-demo-title">Dashboard</h2>
          <p className="muted">The first Tab shows the link; Enter moves the focus here.</p>
          <a href="#" onClick={stay}>
            Open a report
          </a>
        </section>
      </div>
    </div>
  )
}
