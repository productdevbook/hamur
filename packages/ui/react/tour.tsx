'use client'

import { Tour as TourPrimitive } from '@hamur/ui-react/tour'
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
function Tour<Data = unknown>({ ...props }: TourPrimitive.Root.Props<Data>) {
  return <TourPrimitive.Root {...props} />
}

function TourTrigger({ ...props }: TourPrimitive.Trigger.Props) {
  return <TourPrimitive.Trigger data-slot="tour-trigger" {...props} />
}

function TourPortal({ ...props }: TourPrimitive.Portal.Props) {
  return <TourPrimitive.Portal data-slot="tour-portal" {...props} />
}

function TourBackdrop({ className, ...props }: TourPrimitive.Backdrop.Props) {
  return (
    <TourPrimitive.Backdrop
      data-slot="tour-backdrop"
      className={cn(tourBackdropClassName, className)}
      {...props}
    />
  )
}

function TourSpotlight({ className, ...props }: TourPrimitive.Spotlight.Props) {
  return (
    <TourPrimitive.Spotlight
      data-slot="tour-spotlight"
      className={cn(tourSpotlightClassName, className)}
      {...props}
    />
  )
}

function TourPositioner({ className, ...props }: TourPrimitive.Positioner.Props) {
  return (
    <TourPrimitive.Positioner
      data-slot="tour-positioner"
      className={cn(tourPositionerClassName, className)}
      {...props}
    />
  )
}

function TourPopup({ className, ...props }: TourPrimitive.Popup.Props) {
  return (
    <TourPrimitive.Popup
      data-slot="tour-popup"
      className={cn(tourPopupClassName, className)}
      {...props}
    />
  )
}

function TourArrow({ className, ...props }: TourPrimitive.Arrow.Props) {
  return (
    <TourPrimitive.Arrow
      data-slot="tour-arrow"
      className={cn(tourArrowClassName, className)}
      {...props}
    />
  )
}

function TourTitle({ className, ...props }: TourPrimitive.Title.Props) {
  return (
    <TourPrimitive.Title
      data-slot="tour-title"
      className={cn(tourTitleClassName, className)}
      {...props}
    />
  )
}

function TourDescription({ className, ...props }: TourPrimitive.Description.Props) {
  return (
    <TourPrimitive.Description
      data-slot="tour-description"
      className={cn(tourDescriptionClassName, className)}
      {...props}
    />
  )
}

function TourProgress({ className, ...props }: TourPrimitive.Progress.Props) {
  return (
    <TourPrimitive.Progress
      data-slot="tour-progress"
      className={cn(tourProgressClassName, className)}
      {...props}
    />
  )
}

function TourPrevious({
  className,
  variant = 'outline',
  size = 'default',
  ...props
}: TourPrimitive.Previous.Props & ButtonVariants) {
  return (
    <TourPrimitive.Previous
      data-slot="tour-previous"
      className={cn(buttonVariants({ variant, size }), tourButtonClassName, className)}
      {...props}
    />
  )
}

function TourNext({
  className,
  variant = 'default',
  size = 'default',
  ...props
}: TourPrimitive.Next.Props & ButtonVariants) {
  return (
    <TourPrimitive.Next
      data-slot="tour-next"
      className={cn(buttonVariants({ variant, size }), tourButtonClassName, className)}
      {...props}
    />
  )
}

function TourSkip({
  className,
  variant = 'ghost',
  size = 'default',
  ...props
}: TourPrimitive.Skip.Props & ButtonVariants) {
  return (
    <TourPrimitive.Skip
      data-slot="tour-skip"
      className={cn(buttonVariants({ variant, size }), tourButtonClassName, className)}
      {...props}
    />
  )
}

function TourClose({
  className,
  variant = 'ghost',
  size = 'default',
  ...props
}: TourPrimitive.Close.Props & ButtonVariants) {
  return (
    <TourPrimitive.Close
      data-slot="tour-close"
      className={cn(buttonVariants({ variant, size }), tourButtonClassName, className)}
      {...props}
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
