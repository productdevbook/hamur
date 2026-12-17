'use client'

import type * as React from 'react'
import { Spotlight as SpotlightPrimitive } from '@hamur/ui-react/spotlight'
import type { VariantProps } from 'class-variance-authority'
import {
  spotlightBackdropClassName,
  spotlightCloseClassName,
  spotlightCloseLabelClassName,
  spotlightDescriptionClassName,
  spotlightEmptyClassName,
  spotlightGroupClassName,
  spotlightGroupLabelClassName,
  spotlightInputClassName,
  spotlightItemClassName,
  spotlightListClassName,
  spotlightPopupClassName,
  spotlightSeparatorClassName,
  spotlightStatusClassName,
  spotlightTitleClassName,
  spotlightTriggerClassName,
  spotlightViewportClassName,
} from '../styles/spotlight.ts'
import { cn } from '../styles/utils.ts'
import { buttonVariants } from './button.tsx'

type ButtonVariants = VariantProps<typeof buttonVariants>

// No shadcn item: one name per Base UI part.

// lucide's icons, inline and hidden from assistive technology (10 · As built, BN-309).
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

const Spotlight = SpotlightPrimitive.Root

function SpotlightTrigger({
  className,
  children,
  variant = 'outline',
  size = 'default',
  ...props
}: SpotlightPrimitive.Trigger.Props & ButtonVariants) {
  return (
    <SpotlightPrimitive.Trigger
      data-slot="spotlight-trigger"
      className={cn(buttonVariants({ variant, size }), spotlightTriggerClassName, className)}
      {...props}
    >
      {children}
    </SpotlightPrimitive.Trigger>
  )
}

function SpotlightPortal({ ...props }: SpotlightPrimitive.Portal.Props) {
  return <SpotlightPrimitive.Portal data-slot="spotlight-portal" {...props} />
}

function SpotlightBackdrop({ className, ...props }: SpotlightPrimitive.Backdrop.Props) {
  return (
    <SpotlightPrimitive.Backdrop
      data-slot="spotlight-backdrop"
      className={cn(spotlightBackdropClassName, className)}
      {...props}
    />
  )
}

function SpotlightViewport({ className, ...props }: SpotlightPrimitive.Viewport.Props) {
  return (
    <SpotlightPrimitive.Viewport
      data-slot="spotlight-viewport"
      className={cn(spotlightViewportClassName, className)}
      {...props}
    />
  )
}

function SpotlightPopup({ className, ...props }: SpotlightPrimitive.Popup.Props) {
  return (
    <SpotlightPrimitive.Popup
      data-slot="spotlight-popup"
      className={cn(spotlightPopupClassName, className)}
      {...props}
    />
  )
}

function SpotlightTitle({ className, ...props }: SpotlightPrimitive.Title.Props) {
  return (
    <SpotlightPrimitive.Title
      data-slot="spotlight-title"
      className={cn(spotlightTitleClassName, className)}
      {...props}
    />
  )
}

function SpotlightDescription({ className, ...props }: SpotlightPrimitive.Description.Props) {
  return (
    <SpotlightPrimitive.Description
      data-slot="spotlight-description"
      className={cn(spotlightDescriptionClassName, className)}
      {...props}
    />
  )
}

function SpotlightClose({
  className,
  children,
  variant = 'ghost',
  size = 'icon-sm',
  ...props
}: SpotlightPrimitive.Close.Props & ButtonVariants) {
  return (
    <SpotlightPrimitive.Close
      data-slot="spotlight-close"
      className={cn(buttonVariants({ variant, size }), spotlightCloseClassName, className)}
      {...props}
    >
      {children ?? (
        <>
          <SvgIcon>
            <path d="M18 6 6 18" />
            <path d="m6 6 12 12" />
          </SvgIcon>
          <span className={spotlightCloseLabelClassName}>Close</span>
        </>
      )}
    </SpotlightPrimitive.Close>
  )
}

function SpotlightInput({ className, ...props }: SpotlightPrimitive.Input.Props) {
  return (
    <SpotlightPrimitive.Input
      data-slot="spotlight-input"
      className={cn(spotlightInputClassName, className)}
      {...props}
    />
  )
}

function SpotlightList({ className, ...props }: SpotlightPrimitive.List.Props) {
  return (
    <SpotlightPrimitive.List
      data-slot="spotlight-list"
      className={cn(spotlightListClassName, className)}
      {...props}
    />
  )
}

function SpotlightGroup({ className, ...props }: SpotlightPrimitive.Group.Props) {
  return (
    <SpotlightPrimitive.Group
      data-slot="spotlight-group"
      className={cn(spotlightGroupClassName, className)}
      {...props}
    />
  )
}

function SpotlightGroupLabel({ className, ...props }: SpotlightPrimitive.GroupLabel.Props) {
  return (
    <SpotlightPrimitive.GroupLabel
      data-slot="spotlight-group-label"
      className={cn(spotlightGroupLabelClassName, className)}
      {...props}
    />
  )
}

// `Spotlight.Collection` renders no element, so it has no `data-slot`.
function SpotlightCollection({ ...props }: SpotlightPrimitive.Collection.Props) {
  return <SpotlightPrimitive.Collection {...props} />
}

function SpotlightItem({ className, ...props }: SpotlightPrimitive.Item.Props) {
  return (
    <SpotlightPrimitive.Item
      data-slot="spotlight-item"
      className={cn(spotlightItemClassName, className)}
      {...props}
    />
  )
}

function SpotlightSeparator({ className, ...props }: SpotlightPrimitive.Separator.Props) {
  return (
    <SpotlightPrimitive.Separator
      data-slot="spotlight-separator"
      className={cn(spotlightSeparatorClassName, className)}
      {...props}
    />
  )
}

function SpotlightEmpty({ className, ...props }: SpotlightPrimitive.Empty.Props) {
  return (
    <SpotlightPrimitive.Empty
      data-slot="spotlight-empty"
      className={cn(spotlightEmptyClassName, className)}
      {...props}
    />
  )
}

function SpotlightStatus({ className, ...props }: SpotlightPrimitive.Status.Props) {
  return (
    <SpotlightPrimitive.Status
      data-slot="spotlight-status"
      className={cn(spotlightStatusClassName, className)}
      {...props}
    />
  )
}

export {
  Spotlight,
  SpotlightBackdrop,
  SpotlightClose,
  SpotlightCollection,
  SpotlightDescription,
  SpotlightEmpty,
  SpotlightGroup,
  SpotlightGroupLabel,
  SpotlightInput,
  SpotlightItem,
  SpotlightList,
  SpotlightPopup,
  SpotlightPortal,
  SpotlightSeparator,
  SpotlightStatus,
  SpotlightTitle,
  SpotlightTrigger,
  SpotlightViewport,
}
