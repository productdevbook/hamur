import { Component } from '@angular/core'
import { Button } from '@hamur/ui/angular/button/button'
import { SkipNavLink } from '@hamur/ui/angular/skip-nav-link/skip-nav-link'

@Component({
  selector: 'ui-skip-nav-link-demo',
  imports: [Button, SkipNavLink],
  template: `
    <div class="relative w-full max-w-xl overflow-hidden rounded-lg border bg-background text-sm">
      <a uiSkipNavLink targetId="skip-nav-demo-main" [class]="'data-revealed:absolute'">
        Skip to main content
      </a>
      <header class="flex h-14 items-center gap-4 border-b px-4">
        <strong class="font-semibold">Acme</strong>
        <nav aria-label="Example site" class="flex gap-1">
          <button uiButton variant="ghost" size="sm">Home</button>
          <button uiButton variant="ghost" size="sm">Pricing</button>
          <button uiButton variant="ghost" size="sm">Docs</button>
        </nav>
      </header>
      <section
        id="skip-nav-demo-main"
        aria-labelledby="skip-nav-demo-title"
        class="flex flex-col gap-1 p-4"
      >
        <h2 id="skip-nav-demo-title" class="font-medium">Dashboard</h2>
        <p class="text-muted-foreground">
          Press Tab to show the link, then Enter to jump to the content.
        </p>
      </section>
    </div>
  `,
})
export default class Example {}
