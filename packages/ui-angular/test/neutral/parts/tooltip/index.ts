import { Component, viewChild } from '@angular/core'
import {
  TooltipArrow,
  TooltipHandle,
  TooltipPopup,
  TooltipPortal,
  TooltipPositioner,
  TooltipProvider,
  TooltipRoot,
  TooltipTrigger,
  TooltipViewport,
  createTooltipHandle,
} from '../../../../src/tooltip'
import { PortalBridgeBase, TestNodes } from '../../adapter'
import type { PartDef } from '../../renderer'

/** Bridge for `Tooltip.Portal`: the directive is on an `ng-template`, so it needs a template. */
@Component({
  selector: 'base-ui-test-tooltip-portal',
  imports: [TooltipPortal, TestNodes],
  providers: [{ provide: PortalBridgeBase, useExisting: TooltipPortalBridge }],
  host: { style: 'display: contents' },
  template: `<ng-template
    hamurTooltipPortal
    #portal="hamurTooltipPortal"
    [keepMounted]="props().keepMounted"
    [container]="props().container"
    [className]="props().className"
    [styleFn]="styleFn()"
    [attrs]="attrs()"
    ><ng-container testNodes
  /></ng-template>`,
})
export class TooltipPortalBridge extends PortalBridgeBase {
  private readonly portal = viewChild<TooltipPortal>('portal')

  constructor() {
    super()
    this.portalElement = () => this.portal()?.portal.element
  }

  styleFn() {
    const style = this.props().style
    return typeof style === 'function' ? style : style ? () => style : undefined
  }

  attrs() {
    const { keepMounted, container, className, style, ...rest } = this.props()
    return rest
  }
}

const openChange: PartDef['outputs'] = {
  onOpenChange: ['openChange', (event) => [event.open, event.details]],
  onOpenChangeComplete: ['openChangeComplete', (open) => [open]],
}

export const Tooltip = {
  Provider: {
    kind: 'part',
    directive: TooltipProvider,
    tag: 'div',
    outputs: {},
    noElement: true,
  } satisfies PartDef,
  Root: {
    kind: 'part',
    directive: TooltipRoot,
    tag: 'div',
    outputs: openChange,
    noElement: true,
  } satisfies PartDef,
  Trigger: {
    kind: 'part',
    directive: TooltipTrigger,
    tag: 'button',
    outputs: {},
  } satisfies PartDef,
  Portal: {
    kind: 'part',
    directive: TooltipPortal,
    tag: 'div',
    outputs: {},
    template: TooltipPortalBridge,
  } satisfies PartDef,
  Positioner: {
    kind: 'part',
    directive: TooltipPositioner,
    tag: 'div',
    outputs: {},
  } satisfies PartDef,
  Popup: { kind: 'part', directive: TooltipPopup, tag: 'div', outputs: {} } satisfies PartDef,
  Arrow: { kind: 'part', directive: TooltipArrow, tag: 'div', outputs: {} } satisfies PartDef,
  Viewport: { kind: 'part', directive: TooltipViewport, tag: 'div', outputs: {} } satisfies PartDef,
  Handle: TooltipHandle,
  createHandle: createTooltipHandle,
}
