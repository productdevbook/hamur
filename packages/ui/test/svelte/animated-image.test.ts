import { afterEach } from 'vitest'
import { AnimatedImage } from '../../svelte/animated-image'
import { animatedImageClassName } from '../../styles/animated-image.ts'
import { unmountAll } from './mount.ts'
import { itRendersParts } from './parts.ts'

afterEach(unmountAll)

itRendersParts([
  {
    name: 'AnimatedImage',
    Component: AnimatedImage,
    slot: 'animated-image',
    tag: 'div',
    className: animatedImageClassName,
  },
])
