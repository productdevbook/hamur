import { afterEach } from 'vitest'
import { CameraCapture } from '../../svelte/camera-capture'
import { cameraCaptureClassName } from '../../styles/camera-capture.ts'
import { unmountAll } from './mount.ts'
import { itRendersParts } from './parts.ts'

afterEach(unmountAll)

itRendersParts([
  {
    name: 'CameraCapture',
    Component: CameraCapture,
    slot: 'camera-capture',
    tag: 'div',
    className: cameraCaptureClassName,
  },
])
