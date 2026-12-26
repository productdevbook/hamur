import { afterEach, expect, it } from 'vitest'
import {
  LoadingOverlay,
  LoadingOverlayContent,
  LoadingOverlayOverlay,
} from '../../react/loading-overlay.tsx'
import { slot } from './parts.tsx'
import { cleanup, render } from './render.tsx'

afterEach(cleanup)

it('places the overlay above the content in a relative container', async () => {
  await render(
    <LoadingOverlay loading delay={0} className="mt-7">
      <LoadingOverlayContent>Report</LoadingOverlayContent>
      <LoadingOverlayOverlay>Updating</LoadingOverlayOverlay>
    </LoadingOverlay>,
  )
  expect(slot('loading-overlay')!.classList.contains('relative')).toBe(true)
  expect(slot('loading-overlay')!.classList.contains('mt-7')).toBe(true)
  expect(slot('loading-overlay-overlay')!.classList.contains('absolute')).toBe(true)
  expect(slot('loading-overlay-content')!.nextElementSibling).toBe(slot('loading-overlay-overlay'))
})
