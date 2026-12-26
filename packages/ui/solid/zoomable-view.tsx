import { omit } from 'solid-js'
import type { VariantProps } from 'class-variance-authority'
import { ZoomableView as ZoomableViewPrimitive } from '@hamur/ui-solid/zoomable-view'
import type {
  ZoomableViewContentProps,
  ZoomableViewPanProps,
  ZoomableViewResetProps,
  ZoomableViewRootProps,
  ZoomableViewValueProps,
  ZoomableViewViewportProps,
  ZoomableViewZoomInProps,
  ZoomableViewZoomOutProps,
} from '@hamur/ui-solid/zoomable-view'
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

function ZoomableView(props: ZoomableViewRootProps) {
  const rest = omit(props, 'class')
  return (
    <ZoomableViewPrimitive.Root
      data-slot="zoomable-view"
      class={cn(zoomableViewClassName, props.class)}
      {...rest}
    />
  )
}

function ZoomableViewViewport(props: ZoomableViewViewportProps) {
  const rest = omit(props, 'class')
  return (
    <ZoomableViewPrimitive.Viewport
      data-slot="zoomable-view-viewport"
      class={cn(zoomableViewViewportClassName, props.class)}
      {...rest}
    />
  )
}

function ZoomableViewContent(props: ZoomableViewContentProps) {
  const rest = omit(props, 'class')
  return (
    <ZoomableViewPrimitive.Content
      data-slot="zoomable-view-content"
      class={cn(zoomableViewContentClassName, props.class)}
      {...rest}
    />
  )
}

function ZoomableViewZoomOut(props: ZoomableViewZoomOutProps & ButtonVariants) {
  const rest = omit(props, 'class', 'variant', 'size')
  return (
    <ZoomableViewPrimitive.ZoomOut
      data-slot="zoomable-view-zoom-out"
      class={cn(
        buttonVariants({ variant: props.variant ?? 'outline', size: props.size ?? 'icon-sm' }),
        zoomableViewZoomOutClassName,
        props.class,
      )}
      {...rest}
    />
  )
}

function ZoomableViewValue(props: ZoomableViewValueProps) {
  const rest = omit(props, 'class')
  return (
    <ZoomableViewPrimitive.Value
      data-slot="zoomable-view-value"
      class={cn(zoomableViewValueClassName, props.class)}
      {...rest}
    />
  )
}

function ZoomableViewZoomIn(props: ZoomableViewZoomInProps & ButtonVariants) {
  const rest = omit(props, 'class', 'variant', 'size')
  return (
    <ZoomableViewPrimitive.ZoomIn
      data-slot="zoomable-view-zoom-in"
      class={cn(
        buttonVariants({ variant: props.variant ?? 'outline', size: props.size ?? 'icon-sm' }),
        zoomableViewZoomInClassName,
        props.class,
      )}
      {...rest}
    />
  )
}

function ZoomableViewReset(props: ZoomableViewResetProps & ButtonVariants) {
  const rest = omit(props, 'class', 'variant', 'size')
  return (
    <ZoomableViewPrimitive.Reset
      data-slot="zoomable-view-reset"
      class={cn(
        buttonVariants({ variant: props.variant ?? 'outline', size: props.size ?? 'sm' }),
        zoomableViewResetClassName,
        props.class,
      )}
      {...rest}
    />
  )
}

function ZoomableViewPan(props: ZoomableViewPanProps & ButtonVariants) {
  const rest = omit(props, 'class', 'variant', 'size')
  return (
    <ZoomableViewPrimitive.Pan
      data-slot="zoomable-view-pan"
      class={cn(
        buttonVariants({ variant: props.variant ?? 'outline', size: props.size ?? 'icon-sm' }),
        zoomableViewPanClassName,
        props.class,
      )}
      {...rest}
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
