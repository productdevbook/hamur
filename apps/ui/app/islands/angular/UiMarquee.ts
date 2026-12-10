import { Component } from '@angular/core'
import {
  Marquee,
  MarqueeContent,
  MarqueePlayControl,
  MarqueeViewport,
} from '@hamur/ui/angular/marquee/marquee'

@Component({
  selector: 'ui-marquee-demo',
  imports: [Marquee, MarqueeContent, MarqueePlayControl, MarqueeViewport],
  template: `
    <div uiMarquee aria-label="Latest news" class="w-full max-w-md">
      <button uiMarqueePlayControl></button>
      <div uiMarqueeViewport>
        <ng-template uiMarqueeContent let-props="props">
          <div [uiMarqueeContentElement]="props">
            @for (headline of headlines; track headline) {
              <a href="#" class="text-sm whitespace-nowrap">{{ headline }}</a>
            }
          </div>
        </ng-template>
      </div>
    </div>
  `,
})
export default class Example {
  readonly headlines = [
    'Release 2.4 is out',
    'New docs search',
    'Dark mode for charts',
    'Faster builds',
  ]
}
