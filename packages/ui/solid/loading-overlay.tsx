import { omit } from 'solid-js'
import { LoadingOverlay as LoadingOverlayPrimitive } from '@hamur/ui-solid/loading-overlay'
import type {
  LoadingOverlayRootProps,
  LoadingOverlayContentProps,
  LoadingOverlayOverlayProps,
} from '@hamur/ui-solid/loading-overlay'
import {
  loadingOverlayClassName,
  loadingOverlayContentClassName,
  loadingOverlayOverlayClassName,
} from '../styles/loading-overlay.ts'
import { cn } from '../styles/utils.ts'

function LoadingOverlay(props: LoadingOverlayRootProps) {
  const rest = omit(props, 'class')
  return (
    <LoadingOverlayPrimitive.Root
      data-slot="loading-overlay"
      class={cn(loadingOverlayClassName, props.class)}
      {...rest}
    />
  )
}

function LoadingOverlayContent(props: LoadingOverlayContentProps) {
  const rest = omit(props, 'class')
  return (
    <LoadingOverlayPrimitive.Content
      data-slot="loading-overlay-content"
      class={cn(loadingOverlayContentClassName, props.class)}
      {...rest}
    />
  )
}

function LoadingOverlayOverlay(props: LoadingOverlayOverlayProps) {
  const rest = omit(props, 'class')
  return (
    <LoadingOverlayPrimitive.Overlay
      data-slot="loading-overlay-overlay"
      class={cn(loadingOverlayOverlayClassName, props.class)}
      {...rest}
    />
  )
}

export { LoadingOverlay, LoadingOverlayContent, LoadingOverlayOverlay }
