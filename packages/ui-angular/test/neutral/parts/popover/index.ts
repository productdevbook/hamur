import { Component, viewChild } from '@angular/core'
import {
  PopoverArrow,
  PopoverBackdrop,
  PopoverClose,
  PopoverDescription,
  PopoverHandle,
  PopoverPopup,
  PopoverPortal,
  PopoverPositioner,
  PopoverRoot,
  PopoverTitle,
  PopoverTrigger,
  PopoverViewport,
  createPopoverHandle,
} from '../../../../src/popover'
import { PortalBridgeBase, TestNodes } from '../../adapter'
import type { PartDef } from '../../renderer'

/** Bridge for `Popover.Portal`: the directive is on an `ng-template`, so it needs a template. */
@Component({
  selector: 'base-ui-test-popover-portal',
  imports: [PopoverPortal, TestNodes],
  providers: [{ provide: PortalBridgeBase, useExisting: PopoverPortalBridge }],
  host: { style: 'display: contents' },
  template: `<ng-template
    hamurPopoverPortal
    #portal="hamurPopoverPortal"
    [keepMounted]="props().keepMounted"
    [container]="props().container"
    [className]="props().className"
    [styleFn]="styleFn()"
    [attrs]="attrs()"
    ><ng-container testNodes
  /></ng-template>`,
})
export class PopoverPortalBridge extends PortalBridgeBase {
  private readonly portal = viewChild<PopoverPortal>('portal')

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

export const Popover = {
  Root: {
    kind: 'part',
    directive: PopoverRoot,
    tag: 'div',
    outputs: openChange,
    noElement: true,
  } satisfies PartDef,
  Trigger: {
    kind: 'part',
    directive: PopoverTrigger,
    tag: 'button',
    outputs: {},
  } satisfies PartDef,
  Portal: {
    kind: 'part',
    directive: PopoverPortal,
    tag: 'div',
    outputs: {},
    template: PopoverPortalBridge,
  } satisfies PartDef,
  Positioner: {
    kind: 'part',
    directive: PopoverPositioner,
    tag: 'div',
    outputs: {},
  } satisfies PartDef,
  Popup: { kind: 'part', directive: PopoverPopup, tag: 'div', outputs: {} } satisfies PartDef,
  Arrow: { kind: 'part', directive: PopoverArrow, tag: 'div', outputs: {} } satisfies PartDef,
  Backdrop: { kind: 'part', directive: PopoverBackdrop, tag: 'div', outputs: {} } satisfies PartDef,
  Viewport: { kind: 'part', directive: PopoverViewport, tag: 'div', outputs: {} } satisfies PartDef,
  Title: { kind: 'part', directive: PopoverTitle, tag: 'h2', outputs: {} } satisfies PartDef,
  Description: {
    kind: 'part',
    directive: PopoverDescription,
    tag: 'p',
    outputs: {},
  } satisfies PartDef,
  Close: { kind: 'part', directive: PopoverClose, tag: 'button', outputs: {} } satisfies PartDef,
  Handle: PopoverHandle,
  createHandle: createPopoverHandle,
}
