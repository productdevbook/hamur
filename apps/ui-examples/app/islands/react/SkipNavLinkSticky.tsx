import type { MouseEvent } from 'react'
import { SkipNavLink } from '@hamur/ui-react/skip-nav-link'
import { play } from './_play'

const stay = (event: MouseEvent) => event.preventDefault()

export default function SkipNavLinkStickyExample() {
  return (
    <div className="stack">
      <div className="sn-frame sn-scroll">
        <SkipNavLink className="sn-link" targetId="skip-sticky-main" {...play('SkipNavLink')}>
          Skip to main content
        </SkipNavLink>
        <header className="sn-header sn-sticky">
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
        <div className="sn-filler">
          <p className="muted">Announcements, a banner and a long list sit before the content.</p>
          <p className="muted">The header stays on screen while this part scrolls.</p>
          <p className="muted">Without a scroll margin the target would slide under it.</p>
        </div>
        <section
          id="skip-sticky-main"
          className="sn-main sn-offset"
          aria-labelledby="skip-sticky-title"
        >
          <h2 id="skip-sticky-title">Dashboard</h2>
          <p className="muted">
            scroll-margin-top: 48px keeps this heading below the sticky header.
          </p>
          <a href="#" onClick={stay}>
            Open a report
          </a>
        </section>
      </div>
    </div>
  )
}
