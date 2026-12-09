import { omit } from 'solid-js'
import { Tour as TourPrimitive } from '@hamur/ui-solid/tour'
import type {
  TourArrowProps,
  TourBackdropProps,
  TourCloseProps,
  TourDescriptionProps,
  TourNextProps,
  TourPopupProps,
  TourPortalProps,
  TourPositionerProps,
  TourPreviousProps,
  TourProgressProps,
  TourRootProps,
  TourSkipProps,
  TourSpotlightProps,
  TourTitleProps,
  TourTriggerProps,
} from '@hamur/ui-solid/tour'
import type { VariantProps } from 'class-variance-authority'
import {
  tourArrowClassName,
  tourBackdropClassName,
  tourButtonClassName,
  tourDescriptionClassName,
  tourPopupClassName,
  tourPositionerClassName,
  tourProgressClassName,
  tourSpotlightClassName,
  tourTitleClassName,
} from '../styles/tour.ts'
import { cn } from '../styles/utils.ts'
import { buttonVariants } from './button.tsx'

type ButtonVariants = VariantProps<typeof buttonVariants>

// No shadcn item: one name per Base UI part (docs/design/log/tour.md, decision 51).
function Tour<Data = unknown>(props: TourRootProps<Data>) {
  return <TourPrimitive.Root {...props} />
}

function TourTrigger(props: TourTriggerProps) {
  return <TourPrimitive.Trigger data-slot="tour-trigger" {...props} />
}

function TourPortal(props: TourPortalProps) {
  return <TourPrimitive.Portal data-slot="tour-portal" {...props} />
}

function TourBackdrop(props: TourBackdropProps) {
  const rest = omit(props, 'class')
  return (
    <TourPrimitive.Backdrop
      data-slot="tour-backdrop"
      class={cn(tourBackdropClassName, props.class)}
      {...rest}
    />
  )
}

function TourSpotlight(props: TourSpotlightProps) {
  const rest = omit(props, 'class')
  return (
    <TourPrimitive.Spotlight
      data-slot="tour-spotlight"
      class={cn(tourSpotlightClassName, props.class)}
      {...rest}
    />
  )
}

function TourPositioner(props: TourPositionerProps) {
  const rest = omit(props, 'class')
  return (
    <TourPrimitive.Positioner
      data-slot="tour-positioner"
      class={cn(tourPositionerClassName, props.class)}
      {...rest}
    />
  )
}

function TourPopup(props: TourPopupProps) {
  const rest = omit(props, 'class')
  return (
    <TourPrimitive.Popup
      data-slot="tour-popup"
      class={cn(tourPopupClassName, props.class)}
      {...rest}
    />
  )
}

function TourArrow(props: TourArrowProps) {
  const rest = omit(props, 'class')
  return (
    <TourPrimitive.Arrow
      data-slot="tour-arrow"
      class={cn(tourArrowClassName, props.class)}
      {...rest}
    />
  )
}

function TourTitle(props: TourTitleProps) {
  const rest = omit(props, 'class')
  return (
    <TourPrimitive.Title
      data-slot="tour-title"
      class={cn(tourTitleClassName, props.class)}
      {...rest}
    />
  )
}

function TourDescription(props: TourDescriptionProps) {
  const rest = omit(props, 'class')
  return (
    <TourPrimitive.Description
      data-slot="tour-description"
      class={cn(tourDescriptionClassName, props.class)}
      {...rest}
    />
  )
}

function TourProgress(props: TourProgressProps) {
  const rest = omit(props, 'class')
  return (
    <TourPrimitive.Progress
      data-slot="tour-progress"
      class={cn(tourProgressClassName, props.class)}
      {...rest}
    />
  )
}

function TourPrevious(props: TourPreviousProps & ButtonVariants) {
  const rest = omit(props, 'class', 'variant', 'size')
  return (
    <TourPrimitive.Previous
      data-slot="tour-previous"
      class={cn(
        buttonVariants({ variant: props.variant ?? 'outline', size: props.size ?? 'default' }),
        tourButtonClassName,
        props.class,
      )}
      {...rest}
    />
  )
}

function TourNext(props: TourNextProps & ButtonVariants) {
  const rest = omit(props, 'class', 'variant', 'size')
  return (
    <TourPrimitive.Next
      data-slot="tour-next"
      class={cn(
        buttonVariants({ variant: props.variant ?? 'default', size: props.size ?? 'default' }),
        tourButtonClassName,
        props.class,
      )}
      {...rest}
    />
  )
}

function TourSkip(props: TourSkipProps & ButtonVariants) {
  const rest = omit(props, 'class', 'variant', 'size')
  return (
    <TourPrimitive.Skip
      data-slot="tour-skip"
      class={cn(
        buttonVariants({ variant: props.variant ?? 'ghost', size: props.size ?? 'default' }),
        tourButtonClassName,
        props.class,
      )}
      {...rest}
    />
  )
}

function TourClose(props: TourCloseProps & ButtonVariants) {
  const rest = omit(props, 'class', 'variant', 'size')
  return (
    <TourPrimitive.Close
      data-slot="tour-close"
      class={cn(
        buttonVariants({ variant: props.variant ?? 'ghost', size: props.size ?? 'default' }),
        tourButtonClassName,
        props.class,
      )}
      {...rest}
    />
  )
}

export {
  Tour,
  TourArrow,
  TourBackdrop,
  TourClose,
  TourDescription,
  TourNext,
  TourPopup,
  TourPortal,
  TourPositioner,
  TourPrevious,
  TourProgress,
  TourSkip,
  TourSpotlight,
  TourTitle,
  TourTrigger,
}
