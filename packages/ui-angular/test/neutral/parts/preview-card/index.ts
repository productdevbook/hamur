import { Component, viewChild } from '@angular/core'
import {
  PreviewCardArrow,
  PreviewCardBackdrop,
  PreviewCardHandle,
  PreviewCardPopup,
  PreviewCardPortal,
  PreviewCardPositioner,
  PreviewCardRoot,
  PreviewCardTrigger,
  PreviewCardViewport,
  createPreviewCardHandle,
} from '../../../../src/preview-card'
import { PortalBridgeBase, TestNodes } from '../../adapter'
import type { PartDef } from '../../renderer'

/** Bridge for `PreviewCard.Portal`: the directive is on an `ng-template`, so it needs a template. */
@Component({
  selector: 'base-ui-test-preview-card-portal',
  imports: [PreviewCardPortal, TestNodes],
  providers: [{ provide: PortalBridgeBase, useExisting: PreviewCardPortalBridge }],
  host: { style: 'display: contents' },
  template: `<ng-template
    hamurPreviewCardPortal
    #portal="hamurPreviewCardPortal"
    [keepMounted]="props().keepMounted"
    [container]="props().container"
    [className]="props().className"
    [styleFn]="styleFn()"
    [attrs]="attrs()"
    ><ng-container testNodes
  /></ng-template>`,
})
export class PreviewCardPortalBridge extends PortalBridgeBase {
  private readonly portal = viewChild<PreviewCardPortal>('portal')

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

export const PreviewCard = {
  Root: {
    kind: 'part',
    directive: PreviewCardRoot,
    tag: 'div',
    outputs: openChange,
    noElement: true,
  } satisfies PartDef,
  Trigger: {
    kind: 'part',
    directive: PreviewCardTrigger,
    tag: 'a',
    outputs: {},
  } satisfies PartDef,
  Portal: {
    kind: 'part',
    directive: PreviewCardPortal,
    tag: 'div',
    outputs: {},
    template: PreviewCardPortalBridge,
  } satisfies PartDef,
  Positioner: {
    kind: 'part',
    directive: PreviewCardPositioner,
    tag: 'div',
    outputs: {},
  } satisfies PartDef,
  Popup: { kind: 'part', directive: PreviewCardPopup, tag: 'div', outputs: {} } satisfies PartDef,
  Arrow: { kind: 'part', directive: PreviewCardArrow, tag: 'div', outputs: {} } satisfies PartDef,
  Backdrop: {
    kind: 'part',
    directive: PreviewCardBackdrop,
    tag: 'div',
    outputs: {},
  } satisfies PartDef,
  Viewport: {
    kind: 'part',
    directive: PreviewCardViewport,
    tag: 'div',
    outputs: {},
  } satisfies PartDef,
  Handle: PreviewCardHandle,
  createHandle: createPreviewCardHandle,
}
