import { Component, Directive, computed, input } from '@angular/core'
import {
  PreviewCardPopup as PreviewCardPopupPrimitive,
  PreviewCardPositioner as PreviewCardPositionerPrimitive,
  PreviewCardRoot as PreviewCardRootPrimitive,
  PreviewCardTrigger as PreviewCardTriggerPrimitive,
  provideDefaultInputs,
} from '@hamur/ui-angular/preview-card'
import {
  hoverCardContentClassName,
  hoverCardContentPositionerClassName,
} from '../../styles/hover-card.ts'
import { cn } from '../../styles/utils.ts'

type PositionerProps = {
  [
    K in
      | 'anchor'
      | 'positionMethod'
      | 'collisionBoundary'
      | 'collisionPadding'
      | 'sticky'
      | 'arrowPadding'
      | 'disableAnchorTracking'
      | 'collisionAvoidance'
  ]?: ReturnType<PreviewCardPositionerPrimitive[K]>
}

type ClassValue = Parameters<typeof cn>[number]

/** On an `ng-container`, as `PreviewCard.Root` has no element: `<ng-container uiHoverCard>`. */
@Directive({
  selector: '[uiHoverCard]',
  hostDirectives: [
    {
      directive: PreviewCardRootPrimitive,
      inputs: ['open', 'defaultOpen', 'actionsRef', 'handle', 'triggerId', 'defaultTriggerId'],
      outputs: ['openChange', 'openChangeComplete'],
    },
  ],
})
class HoverCard {}

/** `<a uiHoverCardTrigger href="…">`: the Base UI trigger, a link. */
@Directive({
  selector: '[uiHoverCardTrigger]',
  hostDirectives: [
    {
      directive: PreviewCardTriggerPrimitive,
      inputs: ['id', 'payload', 'handle', 'delay', 'closeDelay', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'hover-card-trigger' },
})
class HoverCardTrigger {}

/**
 * `<div uiHoverCardContent side="top">` inside `<ng-template hamurPreviewCardPortal>` (the Base UI
 * portal, which React's `HoverCardContent` renders itself): the host is the Base UI positioner,
 * with React's `side`, `sideOffset`, `align` and `alignOffset` as its defaults
 * (`provideDefaultInputs`; a bound input wins), and the template renders the popup
 * (`data-slot="hover-card-content"`, where `class` goes) around the content.
 */
@Component({
  selector: '[uiHoverCardContent]',
  imports: [PreviewCardPopupPrimitive],
  hostDirectives: [
    {
      directive: PreviewCardPositionerPrimitive,
      inputs: ['side', 'sideOffset', 'align', 'alignOffset'],
    },
  ],
  providers: [
    provideDefaultInputs(PreviewCardPositionerPrimitive, {
      positionerProps: () => HoverCardContent,
      side: 'bottom',
      sideOffset: 4,
      align: 'center',
      alignOffset: 4,
    }),
  ],
  host: { '[class]': 'positionerClassName' },
  template: `
    <div hamurPreviewCardPopup data-slot="hover-card-content" [class]="computedClass()">
      <ng-content />
    </div>
  `,
})
class HoverCardContent {
  readonly positionerProps = input<PositionerProps>()
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly positionerClassName = hoverCardContentPositionerClassName
  protected readonly computedClass = computed(() => cn(hoverCardContentClassName, this.userClass()))
}

export { HoverCard, HoverCardContent, HoverCardTrigger }
