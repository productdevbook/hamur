import { Component } from '@angular/core'
import { Marquee } from '@hamur/ui-angular/marquee'

@Component({
  selector: 'marquee-example',
  imports: [Marquee],
  template: `
    <div>
      <h3 id="marquee-partners" class="marquee-heading">Partners</h3>
      <div
        hamurMarqueeRoot
        class="marquee"
        aria-labelledby="marquee-partners"
        style="width: 340px; max-width: 100%"
      >
        <button hamurMarqueePlayControl class="button button-square marquee-control">
          <svg class="marquee-icon-pause" width="16" height="16" viewBox="0 0 24 24">
            <rect width="4" height="16" x="14" y="4" rx="1" />
            <rect width="4" height="16" x="6" y="4" rx="1" />
          </svg>
          <svg class="marquee-icon-play" width="16" height="16" viewBox="0 0 24 24">
            <polygon points="6 3 20 12 6 21 6 3" />
          </svg>
        </button>
        <div hamurMarqueeViewport class="marquee-viewport">
          <ng-template hamurMarqueeContent let-props="props">
            <ul [hamurMarqueeContentElement]="props" class="marquee-content">
              @for (name of partners; track name) {
                <li>
                  <a class="marquee-logo" [href]="'#' + name.toLowerCase()">{{ name }}</a>
                </li>
              }
            </ul>
          </ng-template>
        </div>
      </div>
    </div>
  `,
})
export default class Example {
  partners = ['Orbit', 'Lumen', 'Cobalt', 'Nimbus', 'Quartz', 'Vertex']
}
