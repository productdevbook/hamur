import { Component, viewChild } from '@angular/core'
import {
  DialogBackdrop,
  DialogClose,
  DialogDescription,
  DialogPopup,
  DialogPortal,
  DialogRoot,
  DialogTitle,
  DialogTrigger,
  DialogViewport,
  DialogHandle,
  createDialogHandle,
} from '../../../../src/dialog'
import { PortalBridgeBase, TestNodes } from '../../adapter'
import type { PartDef } from '../../renderer'

/** Bridge for `Dialog.Portal`: the directive is on an `ng-template`, so it needs a template. */
@Component({
  selector: 'base-ui-test-dialog-portal',
  imports: [DialogPortal, TestNodes],
  providers: [{ provide: PortalBridgeBase, useExisting: DialogPortalBridge }],
  host: { style: 'display: contents' },
  template: `<ng-template
    hamurDialogPortal
    #portal="hamurDialogPortal"
    [keepMounted]="props().keepMounted"
    [container]="props().container"
    [className]="props().className"
    [styleFn]="styleFn()"
    [attrs]="attrs()"
    ><ng-container testNodes
  /></ng-template>`,
})
export class DialogPortalBridge extends PortalBridgeBase {
  private readonly portal = viewChild<DialogPortal>('portal')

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

export const Dialog = {
  Root: {
    kind: 'part',
    directive: DialogRoot,
    tag: 'div',
    outputs: openChange,
    noElement: true,
  } satisfies PartDef,
  Trigger: { kind: 'part', directive: DialogTrigger, tag: 'button', outputs: {} } satisfies PartDef,
  Portal: {
    kind: 'part',
    directive: DialogPortal,
    tag: 'div',
    outputs: {},
    template: DialogPortalBridge,
  } satisfies PartDef,
  Backdrop: { kind: 'part', directive: DialogBackdrop, tag: 'div', outputs: {} } satisfies PartDef,
  Viewport: { kind: 'part', directive: DialogViewport, tag: 'div', outputs: {} } satisfies PartDef,
  Popup: { kind: 'part', directive: DialogPopup, tag: 'div', outputs: {} } satisfies PartDef,
  Title: { kind: 'part', directive: DialogTitle, tag: 'h2', outputs: {} } satisfies PartDef,
  Description: {
    kind: 'part',
    directive: DialogDescription,
    tag: 'p',
    outputs: {},
  } satisfies PartDef,
  Close: { kind: 'part', directive: DialogClose, tag: 'button', outputs: {} } satisfies PartDef,
  Handle: DialogHandle,
  createHandle: createDialogHandle,
}
