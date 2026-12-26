import { afterEach, expect, it } from 'vitest'
import {
  ZoomableView,
  ZoomableViewViewport,
  ZoomableViewContent,
  ZoomableViewZoomIn,
  ZoomableViewValue,
} from '../../react/zoomable-view.tsx'
import { cleanup, interact, render } from './render.tsx'

afterEach(cleanup)

it('updates the zoom state and scale together', async () => {
  const root = await render(
    <ZoomableView>
      <ZoomableViewViewport>
        <ZoomableViewContent>Map</ZoomableViewContent>
      </ZoomableViewViewport>
      <ZoomableViewZoomIn>+</ZoomableViewZoomIn>
      <ZoomableViewValue />
    </ZoomableView>,
  )
  const value = root.querySelector('[data-slot="zoomable-view-value"]')!
  const initial = value.textContent
  await interact(() => root.querySelector('button')!.click())
  expect(
    root.querySelector('[data-slot="zoomable-view-viewport"]')?.hasAttribute('data-zoomed'),
  ).toBe(true)
  expect(value.textContent).not.toBe(initial)
})
