import { afterEach, expect, it } from 'vitest'
import {
  AnimatedImage,
  AnimatedImagePlayControl,
  AnimatedImageImage,
  AnimatedImageStill,
} from '../../react/animated-image.tsx'
import { cleanup, interact, render } from './render.tsx'

afterEach(cleanup)

it('keeps the control above the still when playback changes', async () => {
  const root = await render(
    <AnimatedImage defaultPlaying={false}>
      <AnimatedImagePlayControl />
      <AnimatedImageImage src="ball.gif" alt="Bouncing ball" />
      <AnimatedImageStill />
    </AnimatedImage>,
  )
  const control = root.querySelector('button')!
  expect(control.querySelectorAll('svg[aria-hidden=true]')).toHaveLength(2)
  expect(control.classList.contains('z-10')).toBe(true)
  expect(root.querySelector('canvas')?.dataset.slot).toBe('animated-image-still')
  expect(control.hasAttribute('data-playing')).toBe(false)
  await interact(() => control.click())
  expect(control.hasAttribute('data-playing')).toBe(true)
})
