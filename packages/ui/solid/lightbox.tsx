import { omit } from 'solid-js'
import type { ComponentProps } from '@solidjs/web'
import { Lightbox as LightboxPrimitive } from '@hamur/ui-solid/lightbox'
import type {
  LightboxBackdropProps,
  LightboxCaptionProps,
  LightboxCloseProps,
  LightboxControlProps,
  LightboxImageProps,
  LightboxPopupProps,
  LightboxPortalProps,
  LightboxRootProps,
  LightboxSlideProps,
  LightboxThumbnailProps,
  LightboxThumbnailsProps,
  LightboxTitleProps,
  LightboxTriggerProps,
  LightboxValueProps,
  LightboxViewportProps,
} from '@hamur/ui-solid/lightbox'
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

function SvgIcon(props: ComponentProps<'svg'>) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
      {...props}
    />
  )
}

function Lightbox(props: LightboxRootProps) {
  return <LightboxPrimitive.Root data-slot="lightbox" {...props} />
}

function LightboxTrigger(props: LightboxTriggerProps) {
  const rest = omit(props, 'class')
  return (
    <LightboxPrimitive.Trigger
      data-slot="lightbox-trigger"
      class={cn(lightboxTriggerClassName, props.class)}
      {...rest}
    />
  )
}

function LightboxPortal(props: LightboxPortalProps) {
  return <LightboxPrimitive.Portal data-slot="lightbox-portal" {...props} />
}

function LightboxBackdrop(props: LightboxBackdropProps) {
  const rest = omit(props, 'class')
  return (
    <LightboxPrimitive.Backdrop
      data-slot="lightbox-backdrop"
      class={cn(lightboxBackdropClassName, props.class)}
      {...rest}
    />
  )
}

function LightboxPopup(props: LightboxPopupProps) {
  const rest = omit(props, 'class')
  return (
    <LightboxPrimitive.Popup
      data-slot="lightbox-popup"
      class={cn(lightboxPopupClassName, props.class)}
      {...rest}
    />
  )
}

function LightboxTitle(props: LightboxTitleProps) {
  const rest = omit(props, 'class')
  return (
    <LightboxPrimitive.Title
      data-slot="lightbox-title"
      class={cn(lightboxTitleClassName, props.class)}
      {...rest}
    />
  )
}

function LightboxClose(props: LightboxCloseProps) {
  const rest = omit(props, 'class', 'children')
  return (
    <LightboxPrimitive.Close
      data-slot="lightbox-close"
      class={cn(lightboxControlClassName, props.class)}
      {...rest}
    >
      {props.children ?? (
        <SvgIcon>
          <path d="M18 6 6 18" />
          <path d="m6 6 12 12" />
        </SvgIcon>
      )}
    </LightboxPrimitive.Close>
  )
}

function LightboxPrevious(props: LightboxControlProps) {
  const rest = omit(props, 'class', 'children')
  return (
    <LightboxPrimitive.Previous
      data-slot="lightbox-previous"
      class={cn(lightboxControlClassName, lightboxPreviousClassName, props.class)}
      {...rest}
    >
      {props.children ?? (
        <SvgIcon class={lightboxControlIconClassName}>
          <path d="m15 18-6-6 6-6" />
        </SvgIcon>
      )}
    </LightboxPrimitive.Previous>
  )
}

function LightboxNext(props: LightboxControlProps) {
  const rest = omit(props, 'class', 'children')
  return (
    <LightboxPrimitive.Next
      data-slot="lightbox-next"
      class={cn(lightboxControlClassName, lightboxNextClassName, props.class)}
      {...rest}
    >
      {props.children ?? (
        <SvgIcon class={lightboxControlIconClassName}>
          <path d="m9 18 6-6-6-6" />
        </SvgIcon>
      )}
    </LightboxPrimitive.Next>
  )
}

function LightboxValue(props: LightboxValueProps) {
  const rest = omit(props, 'class')
  return (
    <LightboxPrimitive.Value
      data-slot="lightbox-value"
      class={cn(lightboxValueClassName, props.class)}
      {...rest}
    />
  )
}

function LightboxZoomIn(props: LightboxControlProps) {
  const rest = omit(props, 'class', 'children')
  return (
    <LightboxPrimitive.ZoomIn
      data-slot="lightbox-zoom-in"
      class={cn(lightboxControlClassName, props.class)}
      {...rest}
    >
      {props.children ?? (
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

function LightboxZoomOut(props: LightboxControlProps) {
  const rest = omit(props, 'class', 'children')
  return (
    <LightboxPrimitive.ZoomOut
      data-slot="lightbox-zoom-out"
      class={cn(lightboxControlClassName, props.class)}
      {...rest}
    >
      {props.children ?? (
        <SvgIcon>
          <circle cx="11" cy="11" r="8" />
          <path d="m21 21-4.3-4.3" />
          <path d="M8 11h6" />
        </SvgIcon>
      )}
    </LightboxPrimitive.ZoomOut>
  )
}

function LightboxAutoplayControl(props: LightboxControlProps) {
  const rest = omit(props, 'class', 'children')
  return (
    <LightboxPrimitive.AutoplayControl
      data-slot="lightbox-autoplay-control"
      class={cn(lightboxControlClassName, props.class)}
      {...rest}
    >
      {props.children ?? (
        <>
          <SvgIcon class={lightboxAutoplayPlayIconClassName}>
            <polygon points="6 3 20 12 6 21 6 3" />
          </SvgIcon>
          <SvgIcon class={lightboxAutoplayPauseIconClassName}>
            <rect x="14" y="4" width="4" height="16" rx="1" />
            <rect x="6" y="4" width="4" height="16" rx="1" />
          </SvgIcon>
        </>
      )}
    </LightboxPrimitive.AutoplayControl>
  )
}

function LightboxFullscreenButton(props: LightboxControlProps) {
  const rest = omit(props, 'class', 'children')
  return (
    <LightboxPrimitive.FullscreenButton
      data-slot="lightbox-fullscreen-button"
      class={cn(lightboxControlClassName, props.class)}
      {...rest}
    >
      {props.children ?? (
        <>
          <SvgIcon class={lightboxFullscreenEnterIconClassName}>
            <path d="M8 3H5a2 2 0 0 0-2 2v3" />
            <path d="M21 8V5a2 2 0 0 0-2-2h-3" />
            <path d="M3 16v3a2 2 0 0 0 2 2h3" />
            <path d="M16 21h3a2 2 0 0 0 2-2v-3" />
          </SvgIcon>
          <SvgIcon class={lightboxFullscreenExitIconClassName}>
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

function LightboxViewport(props: LightboxViewportProps) {
  const rest = omit(props, 'class')
  return (
    <LightboxPrimitive.Viewport
      data-slot="lightbox-viewport"
      class={cn(lightboxViewportClassName, props.class)}
      {...rest}
    />
  )
}

function LightboxSlide(props: LightboxSlideProps) {
  const rest = omit(props, 'class')
  return (
    <LightboxPrimitive.Slide
      data-slot="lightbox-slide"
      class={cn(lightboxSlideClassName, props.class)}
      {...rest}
    />
  )
}

function LightboxImage(props: LightboxImageProps) {
  const rest = omit(props, 'class')
  return (
    <LightboxPrimitive.Image
      data-slot="lightbox-image"
      class={cn(lightboxImageClassName, props.class)}
      {...rest}
    />
  )
}

function LightboxCaption(props: LightboxCaptionProps) {
  const rest = omit(props, 'class')
  return (
    <LightboxPrimitive.Caption
      data-slot="lightbox-caption"
      class={cn(lightboxCaptionClassName, props.class)}
      {...rest}
    />
  )
}

function LightboxThumbnails(props: LightboxThumbnailsProps) {
  const rest = omit(props, 'class')
  return (
    <LightboxPrimitive.Thumbnails
      data-slot="lightbox-thumbnails"
      class={cn(lightboxThumbnailsClassName, props.class)}
      {...rest}
    />
  )
}

function LightboxThumbnail(props: LightboxThumbnailProps) {
  const rest = omit(props, 'class')
  return (
    <LightboxPrimitive.Thumbnail
      data-slot="lightbox-thumbnail"
      class={cn(lightboxThumbnailClassName, props.class)}
      {...rest}
    />
  )
}

function LightboxBar(props: ComponentProps<'div'>) {
  const rest = omit(props, 'class')
  return <div data-slot="lightbox-bar" class={cn(lightboxBarClassName, props.class)} {...rest} />
}

function LightboxStage(props: ComponentProps<'div'>) {
  const rest = omit(props, 'class')
  return (
    <div data-slot="lightbox-stage" class={cn(lightboxStageClassName, props.class)} {...rest} />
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
