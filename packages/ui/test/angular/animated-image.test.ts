import { afterEach } from 'vitest'
import { AnimatedImage } from '../../angular/animated-image/animated-image.ts'
import { animatedImageClassName } from '../../styles/animated-image.ts'
import { unmountAll } from './render.ts'
import { itRendersParts } from './parts.ts'

afterEach(unmountAll)

itRendersParts([
  {
    name: 'AnimatedImage',
    imports: [AnimatedImage],
    template: `<div uiAnimatedImage class="mt-7"></div>`,
    slot: 'animated-image',
    tag: 'div',
    className: animatedImageClassName,
  },
])
