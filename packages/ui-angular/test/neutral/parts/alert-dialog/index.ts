import { Component, viewChild } from '@angular/core'
import {
  AlertDialogBackdrop,
  AlertDialogClose,
  AlertDialogDescription,
  AlertDialogPopup,
  AlertDialogPortal,
  AlertDialogRoot,
  AlertDialogTitle,
  AlertDialogTrigger,
  AlertDialogViewport,
  AlertDialogHandle,
  createAlertDialogHandle,
} from '../../../../src/alert-dialog'
import { PortalBridgeBase, TestNodes } from '../../adapter'
import type { PartDef } from '../../renderer'

/** Bridge for `AlertDialog.Portal`: the directive is on an `ng-template`, so it needs a template. */
@Component({
  selector: 'base-ui-test-alert-dialog-portal',
  imports: [AlertDialogPortal, TestNodes],
  providers: [{ provide: PortalBridgeBase, useExisting: AlertDialogPortalBridge }],
  host: { style: 'display: contents' },
  template: `<ng-template
    hamurAlertDialogPortal
    #portal="hamurAlertDialogPortal"
    [keepMounted]="props().keepMounted"
    [container]="props().container"
    [className]="props().className"
    [styleFn]="styleFn()"
    [attrs]="attrs()"
    ><ng-container testNodes
  /></ng-template>`,
})
export class AlertDialogPortalBridge extends PortalBridgeBase {
  private readonly portal = viewChild<AlertDialogPortal>('portal')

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

export const AlertDialog = {
  Root: {
    kind: 'part',
    directive: AlertDialogRoot,
    tag: 'div',
    outputs: openChange,
    noElement: true,
  } satisfies PartDef,
  Trigger: {
    kind: 'part',
    directive: AlertDialogTrigger,
    tag: 'button',
    outputs: {},
  } satisfies PartDef,
  Portal: {
    kind: 'part',
    directive: AlertDialogPortal,
    tag: 'div',
    outputs: {},
    template: AlertDialogPortalBridge,
  } satisfies PartDef,
  Backdrop: {
    kind: 'part',
    directive: AlertDialogBackdrop,
    tag: 'div',
    outputs: {},
  } satisfies PartDef,
  Viewport: {
    kind: 'part',
    directive: AlertDialogViewport,
    tag: 'div',
    outputs: {},
  } satisfies PartDef,
  Popup: { kind: 'part', directive: AlertDialogPopup, tag: 'div', outputs: {} } satisfies PartDef,
  Title: { kind: 'part', directive: AlertDialogTitle, tag: 'h2', outputs: {} } satisfies PartDef,
  Description: {
    kind: 'part',
    directive: AlertDialogDescription,
    tag: 'p',
    outputs: {},
  } satisfies PartDef,
  Close: {
    kind: 'part',
    directive: AlertDialogClose,
    tag: 'button',
    outputs: {},
  } satisfies PartDef,
  Handle: AlertDialogHandle,
  createHandle: createAlertDialogHandle,
}
