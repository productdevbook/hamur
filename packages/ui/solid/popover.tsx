import { buttonVariants } from './button.tsx'
import { omit } from 'solid-js'
import type { ComponentProps } from '@solidjs/web'
import { Popover as PopoverPrimitive } from '@hamur/ui-solid/popover'
import type {
  PopoverDescriptionProps,
  PopoverPopupProps,
  PopoverPositionerProps,
  PopoverRootProps,
  PopoverTitleProps,
  PopoverTriggerProps,
} from '@hamur/ui-solid/popover'
import {
  popoverContentClassName,
  popoverScrollClassName,
  popoverContentPositionerClassName,
  popoverDescriptionClassName,
  popoverHeaderClassName,
  popoverTitleClassName,
} from '../styles/popover.ts'
import { cn } from '../styles/utils.ts'

function Popover(props: PopoverRootProps) {
  return <PopoverPrimitive.Root data-slot="popover" {...props} />
}

function PopoverTrigger(props: PopoverTriggerProps) {
  return <PopoverPrimitive.Trigger data-slot="popover-trigger" {...props} />
}

function PopoverContent(
  props: PopoverPopupProps &
    Pick<PopoverPositionerProps, 'align' | 'alignOffset' | 'side' | 'sideOffset'> & {
      positionerProps?: Pick<
        PopoverPositionerProps,
        | 'anchor'
        | 'positionMethod'
        | 'collisionBoundary'
        | 'collisionPadding'
        | 'sticky'
        | 'arrowPadding'
        | 'disableAnchorTracking'
        | 'collisionAvoidance'
      >
    },
) {
  const rest = omit(props, 'positionerProps', 'class', 'align', 'alignOffset', 'side', 'sideOffset')
  return (
    <PopoverPrimitive.Portal>
      <PopoverPrimitive.Positioner
        align={props.align ?? 'center'}
        alignOffset={props.alignOffset ?? 0}
        side={props.side ?? 'bottom'}
        sideOffset={props.sideOffset ?? 4}
        class={popoverContentPositionerClassName}
        {...props.positionerProps}
      >
        <PopoverPrimitive.Popup
          data-slot="popover-content"
          class={cn(popoverContentClassName, popoverScrollClassName, props.class)}
          {...rest}
        />
      </PopoverPrimitive.Positioner>
    </PopoverPrimitive.Portal>
  )
}

function PopoverHeader(props: ComponentProps<'div'>) {
  const rest = omit(props, 'class')
  return (
    <div data-slot="popover-header" class={cn(popoverHeaderClassName, props.class)} {...rest} />
  )
}

function PopoverTitle(props: PopoverTitleProps) {
  const rest = omit(props, 'class')
  return (
    <PopoverPrimitive.Title
      data-slot="popover-title"
      class={cn(popoverTitleClassName, props.class)}
      {...rest}
    />
  )
}

function PopoverDescription(props: PopoverDescriptionProps) {
  const rest = omit(props, 'class')
  return (
    <PopoverPrimitive.Description
      data-slot="popover-description"
      class={cn(popoverDescriptionClassName, props.class)}
      {...rest}
    />
  )
}

function PopoverClose(props: ComponentProps<typeof PopoverPrimitive.Close>) {
  const rest = omit(props, 'class')
  return (
    <PopoverPrimitive.Close
      data-slot="popover-close"
      class={cn(buttonVariants(), props.class)}
      {...rest}
    />
  )
}

export {
  PopoverClose,
  Popover,
  PopoverContent,
  PopoverDescription,
  PopoverHeader,
  PopoverTitle,
  PopoverTrigger,
}
