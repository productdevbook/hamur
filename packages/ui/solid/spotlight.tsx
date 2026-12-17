import { omit } from 'solid-js'
import type { ComponentProps } from '@solidjs/web'
import { Spotlight as SpotlightPrimitive } from '@hamur/ui-solid/spotlight'
import type {
  SpotlightBackdropProps,
  SpotlightCloseProps,
  SpotlightCollectionProps,
  SpotlightDescriptionProps,
  SpotlightEmptyProps,
  SpotlightGroupLabelProps,
  SpotlightGroupProps,
  SpotlightInputProps,
  SpotlightItemProps,
  SpotlightListProps,
  SpotlightPopupProps,
  SpotlightPortalProps,
  SpotlightSeparatorProps,
  SpotlightStatusProps,
  SpotlightTitleProps,
  SpotlightTriggerProps,
  SpotlightViewportProps,
} from '@hamur/ui-solid/spotlight'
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

// lucide's icons, inline and hidden from assistive technology (10 · As built, BN-309).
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

const Spotlight = SpotlightPrimitive.Root

function SpotlightTrigger(props: SpotlightTriggerProps & ButtonVariants) {
  const rest = omit(props, 'class', 'variant', 'size', 'children')
  return (
    <SpotlightPrimitive.Trigger
      data-slot="spotlight-trigger"
      class={cn(
        buttonVariants({ variant: props.variant ?? 'outline', size: props.size ?? 'default' }),
        spotlightTriggerClassName,
        props.class,
      )}
      {...rest}
    >
      {props.children}
    </SpotlightPrimitive.Trigger>
  )
}

function SpotlightPortal(props: SpotlightPortalProps) {
  return <SpotlightPrimitive.Portal data-slot="spotlight-portal" {...props} />
}

function SpotlightBackdrop(props: SpotlightBackdropProps) {
  const rest = omit(props, 'class')
  return (
    <SpotlightPrimitive.Backdrop
      data-slot="spotlight-backdrop"
      class={cn(spotlightBackdropClassName, props.class)}
      {...rest}
    />
  )
}

function SpotlightViewport(props: SpotlightViewportProps) {
  const rest = omit(props, 'class')
  return (
    <SpotlightPrimitive.Viewport
      data-slot="spotlight-viewport"
      class={cn(spotlightViewportClassName, props.class)}
      {...rest}
    />
  )
}

function SpotlightPopup(props: SpotlightPopupProps) {
  const rest = omit(props, 'class')
  return (
    <SpotlightPrimitive.Popup
      data-slot="spotlight-popup"
      class={cn(spotlightPopupClassName, props.class)}
      {...rest}
    />
  )
}

function SpotlightTitle(props: SpotlightTitleProps) {
  const rest = omit(props, 'class')
  return (
    <SpotlightPrimitive.Title
      data-slot="spotlight-title"
      class={cn(spotlightTitleClassName, props.class)}
      {...rest}
    />
  )
}

function SpotlightDescription(props: SpotlightDescriptionProps) {
  const rest = omit(props, 'class')
  return (
    <SpotlightPrimitive.Description
      data-slot="spotlight-description"
      class={cn(spotlightDescriptionClassName, props.class)}
      {...rest}
    />
  )
}

function SpotlightClose(props: SpotlightCloseProps & ButtonVariants) {
  const rest = omit(props, 'class', 'variant', 'size', 'children')
  return (
    <SpotlightPrimitive.Close
      data-slot="spotlight-close"
      class={cn(
        buttonVariants({ variant: props.variant ?? 'ghost', size: props.size ?? 'icon-sm' }),
        spotlightCloseClassName,
        props.class,
      )}
      {...rest}
    >
      {props.children ?? (
        <>
          <SvgIcon>
            <path d="M18 6 6 18" />
            <path d="m6 6 12 12" />
          </SvgIcon>
          <span class={spotlightCloseLabelClassName}>Close</span>
        </>
      )}
    </SpotlightPrimitive.Close>
  )
}

function SpotlightInput(props: SpotlightInputProps) {
  const rest = omit(props, 'class')
  return (
    <SpotlightPrimitive.Input
      data-slot="spotlight-input"
      class={cn(spotlightInputClassName, props.class)}
      {...rest}
    />
  )
}

function SpotlightList(props: SpotlightListProps) {
  const rest = omit(props, 'class')
  return (
    <SpotlightPrimitive.List
      data-slot="spotlight-list"
      class={cn(spotlightListClassName, props.class)}
      {...rest}
    />
  )
}

function SpotlightGroup(props: SpotlightGroupProps) {
  const rest = omit(props, 'class')
  return (
    <SpotlightPrimitive.Group
      data-slot="spotlight-group"
      class={cn(spotlightGroupClassName, props.class)}
      {...rest}
    />
  )
}

function SpotlightGroupLabel(props: SpotlightGroupLabelProps) {
  const rest = omit(props, 'class')
  return (
    <SpotlightPrimitive.GroupLabel
      data-slot="spotlight-group-label"
      class={cn(spotlightGroupLabelClassName, props.class)}
      {...rest}
    />
  )
}

// `Spotlight.Collection` renders no element, so it has no `data-slot`.
function SpotlightCollection(props: SpotlightCollectionProps) {
  return <SpotlightPrimitive.Collection {...props} />
}

function SpotlightItem(props: SpotlightItemProps) {
  const rest = omit(props, 'class')
  return (
    <SpotlightPrimitive.Item
      data-slot="spotlight-item"
      class={cn(spotlightItemClassName, props.class)}
      {...rest}
    />
  )
}

function SpotlightSeparator(props: SpotlightSeparatorProps) {
  const rest = omit(props, 'class')
  return (
    <SpotlightPrimitive.Separator
      data-slot="spotlight-separator"
      class={cn(spotlightSeparatorClassName, props.class)}
      {...rest}
    />
  )
}

function SpotlightEmpty(props: SpotlightEmptyProps) {
  const rest = omit(props, 'class')
  return (
    <SpotlightPrimitive.Empty
      data-slot="spotlight-empty"
      class={cn(spotlightEmptyClassName, props.class)}
      {...rest}
    />
  )
}

function SpotlightStatus(props: SpotlightStatusProps) {
  const rest = omit(props, 'class')
  return (
    <SpotlightPrimitive.Status
      data-slot="spotlight-status"
      class={cn(spotlightStatusClassName, props.class)}
      {...rest}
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
