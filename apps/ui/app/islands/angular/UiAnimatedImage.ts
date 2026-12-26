import { Component } from '@angular/core'
import {
  AnimatedImage,
  AnimatedImageImage,
  AnimatedImagePlayControl,
  AnimatedImageStill,
} from '@hamur/ui/angular/animated-image/animated-image'
import photo from '../../../../ui-examples/app/assets/animated-image-ball.gif'

@Component({
  selector: 'ui-animated-image-demo',
  imports: [AnimatedImage, AnimatedImageImage, AnimatedImagePlayControl, AnimatedImageStill],
  template: `
    <div uiAnimatedImage>
      <button uiAnimatedImagePlayControl></button>
      <img
        uiAnimatedImageImage
        [src]="photo"
        alt="A blue ball bouncing across a pale floor"
        [width]="240"
        [height]="160"
      />
      <canvas uiAnimatedImageStill></canvas>
    </div>
  `,
})
export default class Example {
  readonly photo = photo
}
