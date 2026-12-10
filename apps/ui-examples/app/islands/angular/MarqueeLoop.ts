import { Component, signal } from '@angular/core'
import { Marquee, type MarqueePlayingChangeEvent } from '@hamur/ui-angular/marquee'

@Component({
  selector: 'marquee-loop-example',
  imports: [Marquee],
  template: `
    <div class="stack">
      <div
        hamurMarqueeRoot
        class="marquee"
        aria-label="Announcement"
        [loopCount]="3"
        style="width: 340px; max-width: 100%"
        (loopComplete)="passes.set($event)"
        (complete)="done.set(true)"
        (playingChange)="onPlayingChange($event)"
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
              Free delivery on every order this weekend
            </div>
          </ng-template>
        </div>
      </div>
      <p class="muted marquee-log">
        {{ done() ? 'Done after 3 passes' : passes() + ' of 3 passes' }}
      </p>
    </div>
  `,
})
export default class Example {
  passes = signal(0)
  done = signal(false)

  onPlayingChange({ playing }: MarqueePlayingChangeEvent) {
    if (playing && this.done()) {
      this.done.set(false)
      this.passes.set(0)
    }
  }
}
