import { afterEach } from 'vitest'
import { AnimatedImage } from '../../solid/animated-image.tsx'
import { animatedImageClassName } from '../../styles/animated-image.ts'
import { cleanup } from './render.tsx'
import { itRendersParts } from './parts.tsx'

afterEach(cleanup)

itRendersParts([
  {
    name: 'AnimatedImage',
    Component: AnimatedImage,
    slot: 'animated-image',
    tag: 'div',
    className: animatedImageClassName,
  },
])
