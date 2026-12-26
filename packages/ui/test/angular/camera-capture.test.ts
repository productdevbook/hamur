import { afterEach } from 'vitest'
import { CameraCapture } from '../../angular/camera-capture/camera-capture.ts'
import { cameraCaptureClassName } from '../../styles/camera-capture.ts'
import { unmountAll } from './render.ts'
import { itRendersParts } from './parts.ts'

afterEach(unmountAll)

itRendersParts([
  {
    name: 'CameraCapture',
    imports: [CameraCapture],
    template: `<div uiCameraCapture class="mt-7"></div>`,
    slot: 'camera-capture',
    tag: 'div',
    className: cameraCaptureClassName,
  },
])
