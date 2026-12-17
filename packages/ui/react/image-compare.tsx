'use client'

import { ImageCompare as ImageComparePrimitive } from '@hamur/ui-react/image-compare'
import {
  imageCompareClassName,
  imageCompareDividerClassName,
  imageCompareHandleClassName,
  imageCompareLayerClassName,
} from '../styles/image-compare.ts'
import { cn } from '../styles/utils.ts'

function ImageCompare({ className, ...props }: ImageComparePrimitive.Root.Props) {
  return (
    <ImageComparePrimitive.Root
      data-slot="image-compare"
      className={cn(imageCompareClassName, className)}
      {...props}
    />
  )
}

function ImageCompareBefore({ className, ...props }: ImageComparePrimitive.Before.Props) {
  return (
    <ImageComparePrimitive.Before
      data-slot="image-compare-before"
      className={cn(imageCompareLayerClassName, className)}
      {...props}
    />
  )
}

function ImageCompareAfter({ className, ...props }: ImageComparePrimitive.After.Props) {
  return (
    <ImageComparePrimitive.After
      data-slot="image-compare-after"
      className={cn(imageCompareLayerClassName, className)}
      {...props}
    />
  )
}

function ImageCompareDivider({ className, ...props }: ImageComparePrimitive.Divider.Props) {
  return (
    <ImageComparePrimitive.Divider
      data-slot="image-compare-divider"
      className={cn(imageCompareDividerClassName, className)}
      {...props}
    />
  )
}

function ImageCompareHandle({ className, ...props }: ImageComparePrimitive.Handle.Props) {
  return (
    <ImageComparePrimitive.Handle
      data-slot="image-compare-handle"
      className={cn(imageCompareHandleClassName, className)}
      {...props}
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
