import { Component } from '@angular/core'
import { AnimatedImage } from '@hamur/ui-angular/animated-image'
import ball from '../../assets/animated-image-ball.gif'

@Component({
  selector: 'animated-image-example',
  imports: [AnimatedImage],
  template: `
    <div class="animated-image-demo">
      <div hamurAnimatedImageRoot class="animated-image">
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
          alt="A blue ball bouncing across a pale floor"
          [src]="ball"
        />
        <canvas hamurAnimatedImageStill class="animated-image-still"></canvas>
        <span class="animated-image-badge" aria-hidden="true">GIF</span>
      </div>
      <p class="muted">
        Under reduced motion the ball starts stopped. The first frame is drawn on a canvas once the
        image has loaded.
      </p>
    </div>
  `,
})
export default class Example {
  ball = ball
}
