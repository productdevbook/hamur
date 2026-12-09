import { Component, viewChild } from '@angular/core'
import {
  TourArrow,
  TourBackdrop,
  TourClose,
  TourDescription,
  TourHandle,
  TourNext,
  TourPopup,
  TourPortal,
  TourPositioner,
  TourPrevious,
  TourProgress,
  TourRoot,
  TourSkip,
  TourSpotlight,
  TourTitle,
  TourTrigger,
  createTourHandle,
} from '../../../../src/tour'
import { PortalBridgeBase, TestNodes } from '../../adapter'
import type { PartDef } from '../../renderer'

/** Bridge for `Tour.Portal`: the directive is on an `ng-template`, so it needs a template. */
@Component({
  selector: 'base-ui-test-tour-portal',
  imports: [TourPortal, TestNodes],
  providers: [{ provide: PortalBridgeBase, useExisting: TourPortalBridge }],
  host: { style: 'display: contents' },
  template: `<ng-template
    hamurTourPortal
    #portal="hamurTourPortal"
    [keepMounted]="props().keepMounted"
    [container]="props().container"
    [className]="props().className"
    [styleFn]="styleFn()"
    [attrs]="attrs()"
    ><ng-container testNodes
  /></ng-template>`,
})
export class TourPortalBridge extends PortalBridgeBase {
  private readonly portal = viewChild<TourPortal>('portal')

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

const part = (directive: PartDef['directive'], tag: string) =>
  ({ kind: 'part', directive, tag, outputs: {} }) satisfies PartDef

export const Tour = {
  Root: {
    kind: 'part',
    directive: TourRoot,
    tag: 'div',
    outputs: {
      onOpenChange: ['openChange', (event) => [event.open, event.details]],
      onOpenChangeComplete: ['openChangeComplete', (open) => [open]],
      onStepChange: ['stepChange', (event) => [event.step, event.details]],
    },
    noElement: true,
    // The function child reads the Root's exported signals.
    childArgs: (root: TourRoot) => ({
      step: root.step(),
      index: root.index(),
      count: root.count(),
      first: root.first(),
      last: root.last(),
      open: root.open(),
    }),
  } satisfies PartDef,
  Trigger: part(TourTrigger, 'button'),
  Portal: {
    kind: 'part',
    directive: TourPortal,
    tag: 'div',
    outputs: {},
    template: TourPortalBridge,
  } satisfies PartDef,
  Backdrop: part(TourBackdrop, 'div'),
  Spotlight: part(TourSpotlight, 'div'),
  Positioner: part(TourPositioner, 'div'),
  Popup: part(TourPopup, 'div'),
  Arrow: part(TourArrow, 'div'),
  Title: part(TourTitle, 'h2'),
  Description: part(TourDescription, 'p'),
  Progress: part(TourProgress, 'span'),
  Previous: part(TourPrevious, 'button'),
  Next: part(TourNext, 'button'),
  Skip: part(TourSkip, 'button'),
  Close: part(TourClose, 'button'),
  Handle: TourHandle,
  createHandle: createTourHandle,
}
