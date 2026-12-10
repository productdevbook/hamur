import { Component, signal } from '@angular/core'
import { Marquee } from '@hamur/ui-angular/marquee'

const SHORT = 'Blue in Green'
const LONG = 'Piano Concerto No. 2 in C minor, Op. 18: II. Adagio sostenuto'

@Component({
  selector: 'marquee-overflow-example',
  imports: [Marquee],
  template: `
    <div class="stack">
      <div
        hamurMarqueeRoot
        class="marquee"
        aria-label="Now playing"
        [overflowOnly]="true"
        style="width: 280px; max-width: 100%"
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
            <div [hamurMarqueeContentElement]="props" class="marquee-title">
              {{ long() ? LONG : SHORT }}
            </div>
          </ng-template>
        </div>
      </div>
      <button
        type="button"
        class="button marquee-length"
        [attr.aria-pressed]="long()"
        (click)="long.set(!long())"
      >
        Long title
      </button>
    </div>
  `,
})
export default class Example {
  readonly SHORT = SHORT
  readonly LONG = LONG
  long = signal(false)
}
