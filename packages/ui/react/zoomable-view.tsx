'use client'

import type { VariantProps } from 'class-variance-authority'
import { ZoomableView as ZoomableViewPrimitive } from '@hamur/ui-react/zoomable-view'
import {
  zoomableViewClassName,
  zoomableViewContentClassName,
  zoomableViewPanClassName,
  zoomableViewResetClassName,
  zoomableViewValueClassName,
  zoomableViewViewportClassName,
  zoomableViewZoomInClassName,
  zoomableViewZoomOutClassName,
} from '../styles/zoomable-view.ts'
import { cn } from '../styles/utils.ts'
import { buttonVariants } from './button.tsx'

type ButtonVariants = VariantProps<typeof buttonVariants>

function ZoomableView({ className, ...props }: ZoomableViewPrimitive.Root.Props) {
  return (
    <ZoomableViewPrimitive.Root
      data-slot="zoomable-view"
      className={cn(zoomableViewClassName, className)}
      {...props}
    />
  )
}

function ZoomableViewViewport({ className, ...props }: ZoomableViewPrimitive.Viewport.Props) {
  return (
    <ZoomableViewPrimitive.Viewport
      data-slot="zoomable-view-viewport"
      className={cn(zoomableViewViewportClassName, className)}
      {...props}
    />
  )
}

function ZoomableViewContent({ className, ...props }: ZoomableViewPrimitive.Content.Props) {
  return (
    <ZoomableViewPrimitive.Content
      data-slot="zoomable-view-content"
      className={cn(zoomableViewContentClassName, className)}
      {...props}
    />
  )
}

function ZoomableViewZoomOut({
  className,
  variant = 'outline',
  size = 'icon-sm',
  ...props
}: ZoomableViewPrimitive.ZoomOut.Props & ButtonVariants) {
  return (
    <ZoomableViewPrimitive.ZoomOut
      data-slot="zoomable-view-zoom-out"
      className={cn(buttonVariants({ variant, size }), zoomableViewZoomOutClassName, className)}
      {...props}
    />
  )
}

function ZoomableViewValue({ className, ...props }: ZoomableViewPrimitive.Value.Props) {
  return (
    <ZoomableViewPrimitive.Value
      data-slot="zoomable-view-value"
      className={cn(zoomableViewValueClassName, className)}
      {...props}
    />
  )
}

function ZoomableViewZoomIn({
  className,
  variant = 'outline',
  size = 'icon-sm',
  ...props
}: ZoomableViewPrimitive.ZoomIn.Props & ButtonVariants) {
  return (
    <ZoomableViewPrimitive.ZoomIn
      data-slot="zoomable-view-zoom-in"
      className={cn(buttonVariants({ variant, size }), zoomableViewZoomInClassName, className)}
      {...props}
    />
  )
}

function ZoomableViewReset({
  className,
  variant = 'outline',
  size = 'sm',
  ...props
}: ZoomableViewPrimitive.Reset.Props & ButtonVariants) {
  return (
    <ZoomableViewPrimitive.Reset
      data-slot="zoomable-view-reset"
      className={cn(buttonVariants({ variant, size }), zoomableViewResetClassName, className)}
      {...props}
    />
  )
}

function ZoomableViewPan({
  className,
  variant = 'outline',
  size = 'icon-sm',
  ...props
}: ZoomableViewPrimitive.Pan.Props & ButtonVariants) {
  return (
    <ZoomableViewPrimitive.Pan
      data-slot="zoomable-view-pan"
      className={cn(buttonVariants({ variant, size }), zoomableViewPanClassName, className)}
      {...props}
    />
  )
}

export {
  ZoomableView,
  ZoomableViewContent,
  ZoomableViewPan,
  ZoomableViewReset,
  ZoomableViewValue,
  ZoomableViewViewport,
  ZoomableViewZoomIn,
  ZoomableViewZoomOut,
}
