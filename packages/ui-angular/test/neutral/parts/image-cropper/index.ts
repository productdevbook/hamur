import {
  ImageCropperArea,
  ImageCropperGrid,
  ImageCropperHandle,
  ImageCropperImage,
  ImageCropperRoot,
  ImageCropperStatus,
  ImageCropperViewport,
} from '../../../../src/image-cropper'
import type { PartDef } from '../../renderer'

const part = (directive: PartDef['directive'], tag: string) =>
  ({ kind: 'part', directive, tag, outputs: {} }) satisfies PartDef

export const ImageCropper = {
  Root: {
    kind: 'part',
    directive: ImageCropperRoot,
    tag: 'div',
    outputs: {
      onValueChange: ['valueChange', (event) => [event.value, event.details]],
      onValueCommitted: ['valueCommitted', (event) => [event.value, event.details]],
      onZoomChange: ['zoomChange', (event) => [event.zoom, event.details]],
      onRotationChange: ['rotationChange', (event) => [event.rotation, event.details]],
      onFlipChange: ['flipChange', (event) => [event.flip, event.details]],
    },
  } satisfies PartDef,
  Viewport: part(ImageCropperViewport, 'div'),
  Image: {
    kind: 'part',
    directive: ImageCropperImage,
    tag: 'img',
    outputs: {
      onLoadingStatusChange: ['loadingStatusChange', (status) => [status]],
    },
  } satisfies PartDef,
  Area: part(ImageCropperArea, 'div'),
  Handle: part(ImageCropperHandle, 'div'),
  Grid: part(ImageCropperGrid, 'div'),
  Status: part(ImageCropperStatus, 'div'),
}
