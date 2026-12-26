import { afterEach, expect, it } from 'vitest'
import {
  CameraCapture,
  CameraCaptureStartTrigger,
  CameraCaptureConfirmTrigger,
} from '../../react/camera-capture.tsx'
import { cleanup, render } from './render.tsx'

afterEach(cleanup)

it('offers start before a photo is available', async () => {
  const root = await render(
    <CameraCapture>
      <CameraCaptureStartTrigger variant="outline">Start</CameraCaptureStartTrigger>
      <CameraCaptureConfirmTrigger>Keep</CameraCaptureConfirmTrigger>
    </CameraCapture>,
  )
  expect(root.querySelector('[data-slot="camera-capture"]')?.getAttribute('data-status')).toBe(
    'idle',
  )
  expect(root.querySelector('button')?.classList.contains('border-border')).toBe(true)
  expect(root.querySelector('[data-slot="camera-capture-confirm-trigger"]')).toBeNull()
})
