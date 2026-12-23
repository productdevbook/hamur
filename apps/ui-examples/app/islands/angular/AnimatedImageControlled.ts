import { Component, computed, signal } from '@angular/core'
import { AnimatedImage } from '@hamur/ui-angular/animated-image'
import ball from '../../assets/animated-image-ball.gif'

@Component({
  selector: 'animated-image-controlled-example',
  imports: [AnimatedImage],
  template: `
    <div class="animated-image-demo">
      <button type="button" class="button" (click)="toggleAll()">
        {{ any() ? 'Stop all' : 'Play all' }}
      </button>
      <div class="animated-image-pair">
        @for (name of balls; track name; let index = $index) {
          <div
            hamurAnimatedImageRoot
            class="animated-image"
            [playing]="playing()[index]"
            (playingChange)="set(index, $event.playing)"
          >
            <button hamurAnimatedImagePlayControl class="animated-image-control">
              <svg class="animated-image-icon-pause" viewBox="0 0 16 16" aria-hidden="true">
                <path d="M5 3h2.5v10H5zM10 3h2.5v10H10z" />
              </svg>
              <svg class="animated-image-icon-play" viewBox="0 0 16 16" aria-hidden="true">
                <path d="M5 3l8 5-8 5z" />
              </svg>
            </button>
            <img
              hamurAnimatedImageImage
              class="animated-image-img"
              width="240"
              height="160"
              [alt]="name"
              [src]="ball"
            />
            <canvas hamurAnimatedImageStill class="animated-image-still"></canvas>
          </div>
        }
      </div>
    </div>
  `,
})
export default class Example {
  ball = ball
  balls = ['First bouncing ball', 'Second bouncing ball']
  playing = signal([true, true])
  any = computed(() => this.playing().some(Boolean))

  set(index: number, next: boolean) {
    this.playing.update((all) => all.map((value, i) => (i === index ? next : value)))
  }

  toggleAll() {
    const next = !this.any()
    this.playing.update((all) => all.map(() => next))
  }
}
