import { Component, signal } from '@angular/core'
import { Marquee } from '@hamur/ui-angular/marquee'

@Component({
  selector: 'marquee-reverse-example',
  imports: [Marquee],
  template: `
    <div class="stack">
      <div
        hamurMarqueeRoot
        class="marquee"
        aria-label="Departures"
        [reverse]="reverse()"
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
              @for (departure of departures; track departure) {
                <li class="marquee-departure">{{ departure }}</li>
              }
            </ul>
          </ng-template>
        </div>
      </div>
      <button
        type="button"
        class="button marquee-reverse"
        [attr.aria-pressed]="reverse()"
        (click)="reverse.set(!reverse())"
      >
        Reverse
      </button>
    </div>
  `,
})
export default class Example {
  departures = ['Lisbon 10:20', 'Oslo 10:45', 'Rome 11:05', 'Vienna 11:30', 'Dublin 11:50']
  reverse = signal(false)
}
