import { omit } from 'solid-js'
import { PreviewCard as PreviewCardPrimitive } from '@hamur/ui-solid/preview-card'
import type {
  PreviewCardPopupProps,
  PreviewCardPositionerProps,
  PreviewCardRootProps,
  PreviewCardTriggerProps,
} from '@hamur/ui-solid/preview-card'
import {
  hoverCardContentClassName,
  hoverCardContentPositionerClassName,
} from '../styles/hover-card.ts'
import { cn } from '../styles/utils.ts'

function HoverCard(props: PreviewCardRootProps) {
  return <PreviewCardPrimitive.Root data-slot="hover-card" {...props} />
}

function HoverCardTrigger(props: PreviewCardTriggerProps) {
  return <PreviewCardPrimitive.Trigger data-slot="hover-card-trigger" {...props} />
}

function HoverCardContent(
  props: PreviewCardPopupProps &
    Pick<PreviewCardPositionerProps, 'align' | 'alignOffset' | 'side' | 'sideOffset'> & {
      positionerProps?: Pick<
        PreviewCardPositionerProps,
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
  const rest = omit(props, 'positionerProps', 'class', 'side', 'sideOffset', 'align', 'alignOffset')
  return (
    <PreviewCardPrimitive.Portal data-slot="hover-card-portal">
      <PreviewCardPrimitive.Positioner
        align={props.align ?? 'center'}
        alignOffset={props.alignOffset ?? 4}
        side={props.side ?? 'bottom'}
        sideOffset={props.sideOffset ?? 4}
        class={hoverCardContentPositionerClassName}
        {...props.positionerProps}
      >
        <PreviewCardPrimitive.Popup
          data-slot="hover-card-content"
          class={cn(hoverCardContentClassName, props.class)}
          {...rest}
        />
      </PreviewCardPrimitive.Positioner>
    </PreviewCardPrimitive.Portal>
  )
}

export { HoverCard, HoverCardContent, HoverCardTrigger }
