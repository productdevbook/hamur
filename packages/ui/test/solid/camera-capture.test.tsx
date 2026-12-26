import { afterEach } from 'vitest'
import { CameraCapture } from '../../solid/camera-capture.tsx'
import { cameraCaptureClassName } from '../../styles/camera-capture.ts'
import { cleanup } from './render.tsx'
import { itRendersParts } from './parts.tsx'

afterEach(cleanup)

itRendersParts([
  {
    name: 'CameraCapture',
    Component: CameraCapture,
    slot: 'camera-capture',
    tag: 'div',
    className: cameraCaptureClassName,
  },
])
