'use client'

import type * as React from 'react'
import { Lightbox as LightboxPrimitive } from '@hamur/ui-react/lightbox'
import type { LightboxItem } from '@hamur/ui-react/lightbox'
import {
  lightboxAutoplayPauseIconClassName,
  lightboxAutoplayPlayIconClassName,
  lightboxBackdropClassName,
  lightboxBarClassName,
  lightboxCaptionClassName,
  lightboxControlClassName,
  lightboxControlIconClassName,
  lightboxFullscreenEnterIconClassName,
  lightboxFullscreenExitIconClassName,
  lightboxImageClassName,
  lightboxNextClassName,
  lightboxPopupClassName,
  lightboxPreviousClassName,
  lightboxSlideClassName,
  lightboxStageClassName,
  lightboxThumbnailClassName,
  lightboxThumbnailsClassName,
  lightboxTitleClassName,
  lightboxTriggerClassName,
  lightboxValueClassName,
  lightboxViewportClassName,
} from '../styles/lightbox.ts'
import { cn } from '../styles/utils.ts'

function SvgIcon({ children, ...props }: React.ComponentProps<'svg'>) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      {children}
    </svg>
  )
}

function Lightbox<Item extends LightboxItem = LightboxItem>({
  ...props
}: LightboxPrimitive.Root.Props<Item>) {
  return <LightboxPrimitive.Root data-slot="lightbox" {...props} />
}

function LightboxTrigger({ className, ...props }: LightboxPrimitive.Trigger.Props) {
  return (
    <LightboxPrimitive.Trigger
      data-slot="lightbox-trigger"
      className={cn(lightboxTriggerClassName, className)}
      {...props}
    />
  )
}

function LightboxPortal({ ...props }: LightboxPrimitive.Portal.Props) {
  return <LightboxPrimitive.Portal data-slot="lightbox-portal" {...props} />
}

function LightboxBackdrop({ className, ...props }: LightboxPrimitive.Backdrop.Props) {
  return (
    <LightboxPrimitive.Backdrop
      data-slot="lightbox-backdrop"
      className={cn(lightboxBackdropClassName, className)}
      {...props}
    />
  )
}

function LightboxPopup({ className, ...props }: LightboxPrimitive.Popup.Props) {
  return (
    <LightboxPrimitive.Popup
      data-slot="lightbox-popup"
      className={cn(lightboxPopupClassName, className)}
      {...props}
    />
  )
}

function LightboxTitle({ className, ...props }: LightboxPrimitive.Title.Props) {
  return (
    <LightboxPrimitive.Title
      data-slot="lightbox-title"
      className={cn(lightboxTitleClassName, className)}
      {...props}
    />
  )
}

function LightboxClose({ className, children, ...props }: LightboxPrimitive.Close.Props) {
  return (
    <LightboxPrimitive.Close
      data-slot="lightbox-close"
      className={cn(lightboxControlClassName, className)}
      {...props}
    >
      {children ?? (
        <SvgIcon>
          <path d="M18 6 6 18" />
          <path d="m6 6 12 12" />
        </SvgIcon>
      )}
    </LightboxPrimitive.Close>
  )
}

function LightboxPrevious({ className, children, ...props }: LightboxPrimitive.Previous.Props) {
  return (
    <LightboxPrimitive.Previous
      data-slot="lightbox-previous"
      className={cn(lightboxControlClassName, lightboxPreviousClassName, className)}
      {...props}
    >
      {children ?? (
        <SvgIcon className={lightboxControlIconClassName}>
          <path d="m15 18-6-6 6-6" />
        </SvgIcon>
      )}
    </LightboxPrimitive.Previous>
  )
}

function LightboxNext({ className, children, ...props }: LightboxPrimitive.Next.Props) {
  return (
    <LightboxPrimitive.Next
      data-slot="lightbox-next"
      className={cn(lightboxControlClassName, lightboxNextClassName, className)}
      {...props}
    >
      {children ?? (
        <SvgIcon className={lightboxControlIconClassName}>
          <path d="m9 18 6-6-6-6" />
        </SvgIcon>
      )}
    </LightboxPrimitive.Next>
  )
}

function LightboxValue({ className, ...props }: LightboxPrimitive.Value.Props) {
  return (
    <LightboxPrimitive.Value
      data-slot="lightbox-value"
      className={cn(lightboxValueClassName, className)}
      {...props}
    />
  )
}

function LightboxZoomIn({ className, children, ...props }: LightboxPrimitive.ZoomIn.Props) {
  return (
    <LightboxPrimitive.ZoomIn
      data-slot="lightbox-zoom-in"
      className={cn(lightboxControlClassName, className)}
      {...props}
    >
      {children ?? (
        <SvgIcon>
          <circle cx="11" cy="11" r="8" />
          <path d="m21 21-4.3-4.3" />
          <path d="M11 8v6" />
          <path d="M8 11h6" />
        </SvgIcon>
      )}
    </LightboxPrimitive.ZoomIn>
  )
}

function LightboxZoomOut({ className, children, ...props }: LightboxPrimitive.ZoomOut.Props) {
  return (
    <LightboxPrimitive.ZoomOut
      data-slot="lightbox-zoom-out"
      className={cn(lightboxControlClassName, className)}
      {...props}
    >
      {children ?? (
        <SvgIcon>
          <circle cx="11" cy="11" r="8" />
          <path d="m21 21-4.3-4.3" />
          <path d="M8 11h6" />
        </SvgIcon>
      )}
    </LightboxPrimitive.ZoomOut>
  )
}

function LightboxAutoplayControl({
  className,
  children,
  ...props
}: LightboxPrimitive.AutoplayControl.Props) {
  return (
    <LightboxPrimitive.AutoplayControl
      data-slot="lightbox-autoplay-control"
      className={cn(lightboxControlClassName, className)}
      {...props}
    >
      {children ?? (
        <>
          <SvgIcon className={lightboxAutoplayPlayIconClassName}>
            <polygon points="6 3 20 12 6 21 6 3" />
          </SvgIcon>
          <SvgIcon className={lightboxAutoplayPauseIconClassName}>
            <rect x="14" y="4" width="4" height="16" rx="1" />
            <rect x="6" y="4" width="4" height="16" rx="1" />
          </SvgIcon>
        </>
      )}
    </LightboxPrimitive.AutoplayControl>
  )
}

function LightboxFullscreenButton({
  className,
  children,
  ...props
}: LightboxPrimitive.FullscreenButton.Props) {
  return (
    <LightboxPrimitive.FullscreenButton
      data-slot="lightbox-fullscreen-button"
      className={cn(lightboxControlClassName, className)}
      {...props}
    >
      {children ?? (
        <>
          <SvgIcon className={lightboxFullscreenEnterIconClassName}>
            <path d="M8 3H5a2 2 0 0 0-2 2v3" />
            <path d="M21 8V5a2 2 0 0 0-2-2h-3" />
            <path d="M3 16v3a2 2 0 0 0 2 2h3" />
            <path d="M16 21h3a2 2 0 0 0 2-2v-3" />
          </SvgIcon>
          <SvgIcon className={lightboxFullscreenExitIconClassName}>
            <path d="M8 3v3a2 2 0 0 1-2 2H3" />
            <path d="M21 8h-3a2 2 0 0 1-2-2V3" />
            <path d="M3 16h3a2 2 0 0 1 2 2v3" />
            <path d="M16 21v-3a2 2 0 0 1 2-2h3" />
          </SvgIcon>
        </>
      )}
    </LightboxPrimitive.FullscreenButton>
  )
}

function LightboxViewport({ className, ...props }: LightboxPrimitive.Viewport.Props) {
  return (
    <LightboxPrimitive.Viewport
      data-slot="lightbox-viewport"
      className={cn(lightboxViewportClassName, className)}
      {...props}
    />
  )
}

function LightboxSlide({ className, ...props }: LightboxPrimitive.Slide.Props) {
  return (
    <LightboxPrimitive.Slide
      data-slot="lightbox-slide"
      className={cn(lightboxSlideClassName, className)}
      {...props}
    />
  )
}

function LightboxImage({ className, ...props }: LightboxPrimitive.Image.Props) {
  return (
    <LightboxPrimitive.Image
      data-slot="lightbox-image"
      className={cn(lightboxImageClassName, className)}
      {...props}
    />
  )
}

function LightboxCaption({ className, ...props }: LightboxPrimitive.Caption.Props) {
  return (
    <LightboxPrimitive.Caption
      data-slot="lightbox-caption"
      className={cn(lightboxCaptionClassName, className)}
      {...props}
    />
  )
}

function LightboxThumbnails({ className, ...props }: LightboxPrimitive.Thumbnails.Props) {
  return (
    <LightboxPrimitive.Thumbnails
      data-slot="lightbox-thumbnails"
      className={cn(lightboxThumbnailsClassName, className)}
      {...props}
    />
  )
}

function LightboxThumbnail({ className, ...props }: LightboxPrimitive.Thumbnail.Props) {
  return (
    <LightboxPrimitive.Thumbnail
      data-slot="lightbox-thumbnail"
      className={cn(lightboxThumbnailClassName, className)}
      {...props}
    />
  )
}

function LightboxBar({ className, ...props }: React.ComponentProps<'div'>) {
  return <div data-slot="lightbox-bar" className={cn(lightboxBarClassName, className)} {...props} />
}

function LightboxStage({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div data-slot="lightbox-stage" className={cn(lightboxStageClassName, className)} {...props} />
  )
}

export {
  Lightbox,
  LightboxAutoplayControl,
  LightboxBackdrop,
  LightboxBar,
  LightboxCaption,
  LightboxClose,
  LightboxFullscreenButton,
  LightboxImage,
  LightboxNext,
  LightboxPopup,
  LightboxPortal,
  LightboxPrevious,
  LightboxSlide,
  LightboxStage,
  LightboxThumbnail,
  LightboxThumbnails,
  LightboxTitle,
  LightboxTrigger,
  LightboxValue,
  LightboxViewport,
  LightboxZoomIn,
  LightboxZoomOut,
}
