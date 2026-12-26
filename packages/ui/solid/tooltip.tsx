import { omit } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { Tooltip as TooltipPrimitive } from '@hamur/ui-solid/tooltip'
import type {
  TooltipPopupProps,
  TooltipPositionerProps,
  TooltipProviderProps,
  TooltipRootProps,
  TooltipTriggerProps,
} from '@hamur/ui-solid/tooltip'
import {
  tooltipArrowClassName,
  tooltipContentClassName,
  tooltipContentPositionerClassName,
} from '../styles/tooltip.ts'
import { cn } from '../styles/utils.ts'

function TooltipProvider(props: TooltipProviderProps) {
  const rest = omit(props, 'delay')
  return (
    <TooltipPrimitive.Provider data-slot="tooltip-provider" delay={props.delay ?? 0} {...rest} />
  )
}

function Tooltip(props: TooltipRootProps) {
  return <TooltipPrimitive.Root data-slot="tooltip" {...props} />
}

function TooltipTrigger(props: TooltipTriggerProps) {
  return <TooltipPrimitive.Trigger data-slot="tooltip-trigger" {...props} />
}

// The popup's children go in before the arrow, so they are elements, not a function of the
// popup's state.
function TooltipContent(
  props: Omit<TooltipPopupProps, 'children'> & { children?: JSX.Element } & Pick<
      TooltipPositionerProps,
      'align' | 'alignOffset' | 'side' | 'sideOffset'
    > & {
      positionerProps?: Pick<
        TooltipPositionerProps,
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
  const rest = omit(
    props,
    'positionerProps',
    'class',
    'side',
    'sideOffset',
    'align',
    'alignOffset',
    'children',
  )
  return (
    <TooltipPrimitive.Portal>
      <TooltipPrimitive.Positioner
        align={props.align ?? 'center'}
        alignOffset={props.alignOffset ?? 0}
        side={props.side ?? 'top'}
        sideOffset={props.sideOffset ?? 4}
        class={tooltipContentPositionerClassName}
        {...props.positionerProps}
      >
        <TooltipPrimitive.Popup
          data-slot="tooltip-content"
          class={cn(tooltipContentClassName, props.class)}
          {...rest}
        >
          {props.children}
          <TooltipPrimitive.Arrow class={tooltipArrowClassName} />
        </TooltipPrimitive.Popup>
      </TooltipPrimitive.Positioner>
    </TooltipPrimitive.Portal>
  )
}

export { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger }
