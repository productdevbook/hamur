import { Button } from '@hamur/ui/solid/button'
import { SkipNavLink } from '@hamur/ui/solid/skip-nav-link'

export default function SkipNavLinkDemo() {
  return (
    <div class="relative w-full max-w-xl overflow-hidden rounded-lg border bg-background text-sm">
      <SkipNavLink targetId="skip-nav-demo-main" class="data-revealed:absolute">
        Skip to main content
      </SkipNavLink>
      <header class="flex h-14 items-center gap-4 border-b px-4">
        <strong class="font-semibold">Acme</strong>
        <nav aria-label="Example site" class="flex gap-1">
          <Button variant="ghost" size="sm">
            Home
          </Button>
          <Button variant="ghost" size="sm">
            Pricing
          </Button>
          <Button variant="ghost" size="sm">
            Docs
          </Button>
        </nav>
      </header>
      <section
        id="skip-nav-demo-main"
        aria-labelledby="skip-nav-demo-title"
        class="flex flex-col gap-1 p-4"
      >
        <h2 id="skip-nav-demo-title" class="font-medium">
          Dashboard
        </h2>
        <p class="text-muted-foreground">
          Press Tab to show the link, then Enter to jump to the content.
        </p>
      </section>
    </div>
  )
}
