import { Component } from '@angular/core'
import { SkipNavLink } from '@hamur/ui-angular/skip-nav-link'

@Component({
  selector: 'skip-nav-link-sticky-example',
  imports: [SkipNavLink],
  template: `
    <div class="stack">
      <div class="sn-frame sn-scroll">
        <a hamurSkipNavLink class="sn-link" targetId="skip-sticky-main"> Skip to main content </a>
        <header class="sn-header sn-sticky">
          <strong>Acme</strong>
          <nav aria-label="Example site" class="sn-nav">
            <a href="#" (click)="$event.preventDefault()">Home</a>
            <a href="#" (click)="$event.preventDefault()">Pricing</a>
            <a href="#" (click)="$event.preventDefault()">Docs</a>
          </nav>
        </header>
        <div class="sn-filler">
          <p class="muted">Announcements, a banner and a long list sit before the content.</p>
          <p class="muted">The header stays on screen while this part scrolls.</p>
          <p class="muted">Without a scroll margin the target would slide under it.</p>
        </div>
        <section
          id="skip-sticky-main"
          class="sn-main sn-offset"
          aria-labelledby="skip-sticky-title"
        >
          <h2 id="skip-sticky-title">Dashboard</h2>
          <p class="muted">scroll-margin-top: 48px keeps this heading below the sticky header.</p>
          <a href="#" (click)="$event.preventDefault()">Open a report</a>
        </section>
      </div>
    </div>
  `,
})
export default class Example {}
