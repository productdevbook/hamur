import { omit } from 'solid-js'
import { ImageCropper as ImageCropperPrimitive } from '@hamur/ui-solid/image-cropper'
import type {
  ImageCropperAreaProps,
  ImageCropperGridProps,
  ImageCropperHandleProps,
  ImageCropperImageProps,
  ImageCropperRootProps,
  ImageCropperStatusProps,
  ImageCropperViewportProps,
} from '@hamur/ui-solid/image-cropper'
import {
  imageCropperAreaClassName,
  imageCropperClassName,
  imageCropperGridClassName,
  imageCropperHandleClassName,
  imageCropperImageClassName,
  imageCropperViewportClassName,
} from '../styles/image-cropper.ts'
import { cn } from '../styles/utils.ts'

function ImageCropper(props: ImageCropperRootProps) {
  const rest = omit(props, 'class')
  return (
    <ImageCropperPrimitive.Root
      data-slot="image-cropper"
      class={cn(imageCropperClassName, props.class)}
      {...rest}
    />
  )
}

function ImageCropperViewport(props: ImageCropperViewportProps) {
  const rest = omit(props, 'class')
  return (
    <ImageCropperPrimitive.Viewport
      data-slot="image-cropper-viewport"
      class={cn(imageCropperViewportClassName, props.class)}
      {...rest}
    />
  )
}

function ImageCropperImage(props: ImageCropperImageProps) {
  const rest = omit(props, 'class')
  return (
    <ImageCropperPrimitive.Image
      data-slot="image-cropper-image"
      class={cn(imageCropperImageClassName, props.class)}
      {...rest}
    />
  )
}

function ImageCropperArea(props: ImageCropperAreaProps) {
  const rest = omit(props, 'class')
  return (
    <ImageCropperPrimitive.Area
      data-slot="image-cropper-area"
      class={cn(imageCropperAreaClassName, props.class)}
      {...rest}
    />
  )
}

function ImageCropperHandle(props: ImageCropperHandleProps) {
  const rest = omit(props, 'class')
  return (
    <ImageCropperPrimitive.Handle
      data-slot="image-cropper-handle"
      class={cn(imageCropperHandleClassName, props.class)}
      {...rest}
    />
  )
}

function ImageCropperGrid(props: ImageCropperGridProps) {
  const rest = omit(props, 'class')
  return (
    <ImageCropperPrimitive.Grid
      data-slot="image-cropper-grid"
      class={cn(imageCropperGridClassName, props.class)}
      {...rest}
    />
  )
}

function ImageCropperStatus(props: ImageCropperStatusProps) {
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
