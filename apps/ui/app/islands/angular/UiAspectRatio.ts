import { Component } from '@angular/core'
import { AspectRatio } from '@hamur/ui/angular/aspect-ratio/aspect-ratio'

@Component({
  selector: 'ui-aspect-ratio-demo',
  imports: [AspectRatio],
  template: `
    <div class="w-full max-w-sm">
      <div uiAspectRatio [ratio]="16 / 9" class="rounded-lg bg-muted">
        <img
          src="https://images.unsplash.com/photo-1588345921523-c2dcdb7f1dcd?w=800&dpr=2&q=80"
          alt="Photo by Drew Beamer"
          class="h-full w-full rounded-lg object-cover dark:brightness-[0.2] dark:grayscale"
        />
      </div>
    </div>
  `,
})
export default class Example {}
