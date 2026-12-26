import { Component, Directive, computed, input } from '@angular/core'
import {
  TooltipArrow as TooltipArrowPrimitive,
  TooltipPopup as TooltipPopupPrimitive,
  TooltipPositioner as TooltipPositionerPrimitive,
  TooltipProvider as TooltipProviderPrimitive,
  TooltipRoot as TooltipRootPrimitive,
  TooltipTrigger as TooltipTriggerPrimitive,
  provideDefaultInputs,
} from '@hamur/ui-angular/tooltip'
import {
  tooltipArrowClassName,
  tooltipContentClassName,
  tooltipContentPositionerClassName,
} from '../../styles/tooltip.ts'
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
  ]?: ReturnType<TooltipPositionerPrimitive[K]>
}

type ClassValue = Parameters<typeof cn>[number]

/**
 * On an `ng-container`, as `Tooltip.Provider` has no element: `<ng-container uiTooltipProvider>`.
 * Its `delay` defaults to React's 0 (`provideDefaultInputs`); a bound one wins.
 */
@Directive({
  selector: '[uiTooltipProvider]',
  hostDirectives: [
    { directive: TooltipProviderPrimitive, inputs: ['delay', 'closeDelay', 'timeout'] },
  ],
  providers: [provideDefaultInputs(TooltipProviderPrimitive, { delay: 0 })],
})
class TooltipProvider {}

/** On an `ng-container`, as `Tooltip.Root` has no element: `<ng-container uiTooltip>`. */
@Directive({
  selector: '[uiTooltip]',
  hostDirectives: [
    {
      directive: TooltipRootPrimitive,
      inputs: [
        'open',
        'defaultOpen',
        'disabled',
        'disableHoverablePopup',
        'trackCursorAxis',
        'actionsRef',
        'handle',
        'triggerId',
        'defaultTriggerId',
      ],
      outputs: ['openChange', 'openChangeComplete'],
    },
  ],
})
class Tooltip {}

@Directive({
  selector: '[uiTooltipTrigger]',
  hostDirectives: [
    {
      directive: TooltipTriggerPrimitive,
      inputs: [
        'disabled',
        'id',
        'payload',
        'handle',
        'delay',
        'closeOnClick',
        'closeDelay',
        'className',
        'styleFn',
      ],
    },
  ],
  host: { 'data-slot': 'tooltip-trigger' },
})
class TooltipTrigger {}

/**
 * `<div uiTooltipContent side="bottom">` inside `<ng-template hamurTooltipPortal>` (the Base UI
 * portal, which React's `TooltipContent` renders itself): the host is the Base UI positioner, with
 * React's `side`, `sideOffset`, `align` and `alignOffset` as its defaults (`provideDefaultInputs`;
 * a bound input wins), and the template renders the popup (`data-slot="tooltip-content"`, where
 * `class` goes) with the content, then the arrow.
 */
@Component({
  selector: '[uiTooltipContent]',
  imports: [TooltipArrowPrimitive, TooltipPopupPrimitive],
  hostDirectives: [
    {
      directive: TooltipPositionerPrimitive,
      inputs: ['side', 'sideOffset', 'align', 'alignOffset'],
    },
  ],
  providers: [
    provideDefaultInputs(TooltipPositionerPrimitive, {
      positionerProps: () => TooltipContent,
      side: 'top',
      sideOffset: 4,
      align: 'center',
      alignOffset: 0,
    }),
  ],
  host: { '[class]': 'positionerClassName' },
  template: `
    <div hamurTooltipPopup data-slot="tooltip-content" [class]="computedClass()">
      <ng-content />
      <div hamurTooltipArrow [class]="arrowClassName"></div>
    </div>
  `,
})
class TooltipContent {
  readonly positionerProps = input<PositionerProps>()
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly positionerClassName = tooltipContentPositionerClassName
  protected readonly arrowClassName = tooltipArrowClassName
  protected readonly computedClass = computed(() => cn(tooltipContentClassName, this.userClass()))
}

export { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger }
