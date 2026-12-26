'use client'

import { LoadingOverlay as LoadingOverlayPrimitive } from '@hamur/ui-react/loading-overlay'
import {
  loadingOverlayClassName,
  loadingOverlayContentClassName,
  loadingOverlayOverlayClassName,
} from '../styles/loading-overlay.ts'
import { cn } from '../styles/utils.ts'

function LoadingOverlay({ className, ...props }: LoadingOverlayPrimitive.Root.Props) {
  return (
    <LoadingOverlayPrimitive.Root
      data-slot="loading-overlay"
      className={cn(loadingOverlayClassName, className)}
      {...props}
    />
  )
}

function LoadingOverlayContent({ className, ...props }: LoadingOverlayPrimitive.Content.Props) {
  return (
    <LoadingOverlayPrimitive.Content
      data-slot="loading-overlay-content"
      className={cn(loadingOverlayContentClassName, className)}
      {...props}
    />
  )
}

function LoadingOverlayOverlay({ className, ...props }: LoadingOverlayPrimitive.Overlay.Props) {
  return (
    <LoadingOverlayPrimitive.Overlay
      data-slot="loading-overlay-overlay"
      className={cn(loadingOverlayOverlayClassName, className)}
      {...props}
    />
  )
}

export { LoadingOverlay, LoadingOverlayContent, LoadingOverlayOverlay }
