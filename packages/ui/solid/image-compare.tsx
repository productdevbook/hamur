import { omit } from 'solid-js'
import { ImageCompare as ImageComparePrimitive } from '@hamur/ui-solid/image-compare'
import type {
  ImageCompareAfterProps,
  ImageCompareBeforeProps,
  ImageCompareDividerProps,
  ImageCompareHandleProps,
  ImageCompareRootProps,
} from '@hamur/ui-solid/image-compare'
import {
  imageCompareClassName,
  imageCompareDividerClassName,
  imageCompareHandleClassName,
  imageCompareLayerClassName,
} from '../styles/image-compare.ts'
import { cn } from '../styles/utils.ts'

function ImageCompare(props: ImageCompareRootProps) {
  const rest = omit(props, 'class')
  return (
    <ImageComparePrimitive.Root
      data-slot="image-compare"
      class={cn(imageCompareClassName, props.class)}
      {...rest}
    />
  )
}

function ImageCompareBefore(props: ImageCompareBeforeProps) {
  const rest = omit(props, 'class')
  return (
    <ImageComparePrimitive.Before
      data-slot="image-compare-before"
      class={cn(imageCompareLayerClassName, props.class)}
      {...rest}
    />
  )
}

function ImageCompareAfter(props: ImageCompareAfterProps) {
  const rest = omit(props, 'class')
  return (
    <ImageComparePrimitive.After
      data-slot="image-compare-after"
      class={cn(imageCompareLayerClassName, props.class)}
      {...rest}
    />
  )
}

function ImageCompareDivider(props: ImageCompareDividerProps) {
  const rest = omit(props, 'class')
  return (
    <ImageComparePrimitive.Divider
      data-slot="image-compare-divider"
      class={cn(imageCompareDividerClassName, props.class)}
      {...rest}
    />
  )
}

function ImageCompareHandle(props: ImageCompareHandleProps) {
  const rest = omit(props, 'class')
  return (
    <ImageComparePrimitive.Handle
      data-slot="image-compare-handle"
      class={cn(imageCompareHandleClassName, props.class)}
      {...rest}
    />
  )
}

export {
  ImageCompare,
  ImageCompareAfter,
  ImageCompareBefore,
  ImageCompareDivider,
  ImageCompareHandle,
}
