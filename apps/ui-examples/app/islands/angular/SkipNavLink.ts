import { Component } from '@angular/core'
import { SkipNavLink } from '@hamur/ui-angular/skip-nav-link'

@Component({
  selector: 'skip-nav-link-example',
  imports: [SkipNavLink],
  template: `
    <div class="stack">
      <div class="sn-frame">
        <a hamurSkipNavLink class="sn-link" targetId="skip-demo-main"> Skip to main content </a>
        <header class="sn-header">
          <strong>Acme</strong>
          <nav aria-label="Example site" class="sn-nav">
            <a href="#" (click)="$event.preventDefault()">Home</a>
            <a href="#" (click)="$event.preventDefault()">Pricing</a>
            <a href="#" (click)="$event.preventDefault()">Docs</a>
          </nav>
        </header>

        <section id="skip-demo-main" class="sn-main" aria-labelledby="skip-demo-title">
          <h2 id="skip-demo-title">Dashboard</h2>
          <p class="muted">The first Tab shows the link; Enter moves the focus here.</p>
          <a href="#" (click)="$event.preventDefault()">Open a report</a>
        </section>
      </div>
    </div>
  `,
})
export default class Example {}
