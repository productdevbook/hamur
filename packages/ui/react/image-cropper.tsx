'use client'

import { ImageCropper as ImageCropperPrimitive } from '@hamur/ui-react/image-cropper'
import {
  imageCropperAreaClassName,
  imageCropperClassName,
  imageCropperGridClassName,
  imageCropperHandleClassName,
  imageCropperImageClassName,
  imageCropperViewportClassName,
} from '../styles/image-cropper.ts'
import { cn } from '../styles/utils.ts'

function ImageCropper({ className, ...props }: ImageCropperPrimitive.Root.Props) {
  return (
    <ImageCropperPrimitive.Root
      data-slot="image-cropper"
      className={cn(imageCropperClassName, className)}
      {...props}
    />
  )
}

function ImageCropperViewport({ className, ...props }: ImageCropperPrimitive.Viewport.Props) {
  return (
    <ImageCropperPrimitive.Viewport
      data-slot="image-cropper-viewport"
      className={cn(imageCropperViewportClassName, className)}
      {...props}
    />
  )
}

function ImageCropperImage({ className, ...props }: ImageCropperPrimitive.Image.Props) {
  return (
    <ImageCropperPrimitive.Image
      data-slot="image-cropper-image"
      className={cn(imageCropperImageClassName, className)}
      {...props}
    />
  )
}

function ImageCropperArea({ className, ...props }: ImageCropperPrimitive.Area.Props) {
  return (
    <ImageCropperPrimitive.Area
      data-slot="image-cropper-area"
      className={cn(imageCropperAreaClassName, className)}
      {...props}
    />
  )
}

function ImageCropperHandle({ className, ...props }: ImageCropperPrimitive.Handle.Props) {
  return (
    <ImageCropperPrimitive.Handle
      data-slot="image-cropper-handle"
      className={cn(imageCropperHandleClassName, className)}
      {...props}
    />
  )
}

function ImageCropperGrid({ className, ...props }: ImageCropperPrimitive.Grid.Props) {
  return (
    <ImageCropperPrimitive.Grid
      data-slot="image-cropper-grid"
      className={cn(imageCropperGridClassName, className)}
      {...props}
    />
  )
}

function ImageCropperStatus(props: ImageCropperPrimitive.Status.Props) {
  return <ImageCropperPrimitive.Status data-slot="image-cropper-status" {...props} />
}

export {
  ImageCropper,
  ImageCropperArea,
  ImageCropperGrid,
  ImageCropperHandle,
  ImageCropperImage,
  ImageCropperStatus,
  ImageCropperViewport,
}
