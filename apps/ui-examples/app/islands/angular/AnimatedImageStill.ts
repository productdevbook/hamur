import { Component } from '@angular/core'
import { AnimatedImage } from '@hamur/ui-angular/animated-image'
import ball from '../../assets/animated-image-ball.gif'
import ballStill from '../../assets/animated-image-ball-still.gif'

@Component({
  selector: 'animated-image-still-example',
  imports: [AnimatedImage],
  template: `
    <div class="animated-image-demo">
      <div hamurAnimatedImageRoot class="animated-image" [defaultPlaying]="false">
        <button hamurAnimatedImagePlayControl class="animated-image-control">
          <svg class="animated-image-icon-pause" viewBox="0 0 16 16" aria-hidden="true">
            <path d="M5 3h2.5v10H5zM10 3h2.5v10H10z" />
          </svg>
          <svg class="animated-image-icon-play" viewBox="0 0 16 16" aria-hidden="true">
            <path d="M5 3l8 5-8 5z" />
          </svg>
        </button>
        <picture hamurAnimatedImagePicture>
          <source hamurAnimatedImageSource [stillSrc]="ballStill" />
          <img
            hamurAnimatedImageImage
            class="animated-image-img"
            width="240"
            height="160"
            alt="A blue ball bouncing across a pale floor"
            [stillSrc]="ballStill"
            [src]="ball"
          />
        </picture>
      </div>
      <p class="muted">
        With a still of its own the page already shows it under reduced motion before any script
        runs, and the animation is not downloaded until it plays.
      </p>
    </div>
  `,
})
export default class Example {
  ball = ball
  ballStill = ballStill
}
