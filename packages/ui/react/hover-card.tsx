'use client'

import { PreviewCard as PreviewCardPrimitive } from '@hamur/ui-react/preview-card'
import {
  hoverCardContentClassName,
  hoverCardContentPositionerClassName,
} from '../styles/hover-card.ts'
import { cn } from '../styles/utils.ts'

function HoverCard({ ...props }: PreviewCardPrimitive.Root.Props) {
  return <PreviewCardPrimitive.Root data-slot="hover-card" {...props} />
}

function HoverCardTrigger({ ...props }: PreviewCardPrimitive.Trigger.Props) {
  return <PreviewCardPrimitive.Trigger data-slot="hover-card-trigger" {...props} />
}

function HoverCardContent({
  positionerProps,
  className,
  side = 'bottom',
  sideOffset = 4,
  align = 'center',
  alignOffset = 4,
  ...props
}: PreviewCardPrimitive.Popup.Props &
  Pick<PreviewCardPrimitive.Positioner.Props, 'align' | 'alignOffset' | 'side' | 'sideOffset'> & {
    positionerProps?: Pick<
      PreviewCardPrimitive.Positioner.Props,
      | 'anchor'
      | 'positionMethod'
      | 'collisionBoundary'
      | 'collisionPadding'
      | 'sticky'
      | 'arrowPadding'
      | 'disableAnchorTracking'
      | 'collisionAvoidance'
    >
  }) {
  return (
    <PreviewCardPrimitive.Portal data-slot="hover-card-portal">
      <PreviewCardPrimitive.Positioner
        align={align}
        alignOffset={alignOffset}
        side={side}
        sideOffset={sideOffset}
        className={hoverCardContentPositionerClassName}
        {...positionerProps}
      >
        <PreviewCardPrimitive.Popup
          data-slot="hover-card-content"
          className={cn(hoverCardContentClassName, className)}
          {...props}
        />
      </PreviewCardPrimitive.Positioner>
    </PreviewCardPrimitive.Portal>
  )
}

export { HoverCard, HoverCardContent, HoverCardTrigger }
