import { Component } from '@angular/core'
import { LinkCard, LinkCardLink } from '@hamur/ui/angular/link-card/link-card'

@Component({
  selector: 'ui-link-card-demo',
  imports: [LinkCard, LinkCardLink],
  template: `
    <div uiLinkCard class="max-w-sm">
      <a uiLinkCardLink href="/ui/components">Styled components</a>
      <p>Browse the collection and copy the parts you need into your project.</p>
      <a
        class="mt-1 inline-flex min-h-8 w-fit items-center rounded-md bg-muted px-3 font-medium hover:underline outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
        href="/ui/themes"
        >View themes</a
      >
    </div>
  `,
})
export default class Example {}
