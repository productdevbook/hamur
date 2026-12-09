import { Component, viewChild } from '@angular/core'
import {
  FloatingPanelBody,
  FloatingPanelClose,
  FloatingPanelDescription,
  FloatingPanelDragHandle,
  FloatingPanelHandle,
  FloatingPanelMaximize,
  FloatingPanelMinimize,
  FloatingPanelPopup,
  FloatingPanelPortal,
  FloatingPanelResizeHandle,
  FloatingPanelRoot,
  FloatingPanelTitle,
  FloatingPanelTrigger,
  createFloatingPanelHandle,
} from '../../../../src/floating-panel'
import { PortalBridgeBase, TestNodes } from '../../adapter'
import type { PartDef } from '../../renderer'

export { DEFAULT_FLOATING_PANEL_LABELS } from '../../../../src/floating-panel'

/** Bridge for `FloatingPanel.Portal`: the directive is on an `ng-template`, so it needs a template. */
@Component({
  selector: 'base-ui-test-floating-panel-portal',
  imports: [FloatingPanelPortal, TestNodes],
  providers: [{ provide: PortalBridgeBase, useExisting: FloatingPanelPortalBridge }],
  host: { style: 'display: contents' },
  template: `<ng-template
    hamurFloatingPanelPortal
    #portal="hamurFloatingPanelPortal"
    [keepMounted]="props().keepMounted"
    [container]="props().container"
    [className]="props().className"
    [styleFn]="styleFn()"
    [attrs]="attrs()"
    ><ng-container testNodes
  /></ng-template>`,
})
export class FloatingPanelPortalBridge extends PortalBridgeBase {
  private readonly portal = viewChild<FloatingPanelPortal>('portal')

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

export const FloatingPanel = {
  Root: {
    kind: 'part',
    directive: FloatingPanelRoot,
    tag: 'div',
    outputs: {
      onOpenChange: ['openChange', (event) => [event.open, event.details]],
      onOpenChangeComplete: ['openChangeComplete', (open) => [open]],
      onPositionChange: ['positionChange', (event) => [event.position, event.details]],
      onPositionCommitted: ['positionCommitted', (event) => [event.position, event.details]],
      onSizeChange: ['sizeChange', (event) => [event.size, event.details]],
      onSizeCommitted: ['sizeCommitted', (event) => [event.size, event.details]],
      onStageChange: ['stageChange', (event) => [event.stage, event.details]],
    },
    noElement: true,
  } satisfies PartDef,
  Trigger: part(FloatingPanelTrigger, 'button'),
  Portal: {
    kind: 'part',
    directive: FloatingPanelPortal,
    tag: 'div',
    outputs: {},
    template: FloatingPanelPortalBridge,
  } satisfies PartDef,
  Popup: part(FloatingPanelPopup, 'div'),
  Title: part(FloatingPanelTitle, 'h2'),
  Description: part(FloatingPanelDescription, 'p'),
  DragHandle: part(FloatingPanelDragHandle, 'div'),
  ResizeHandle: part(FloatingPanelResizeHandle, 'div'),
  Maximize: part(FloatingPanelMaximize, 'button'),
  Minimize: part(FloatingPanelMinimize, 'button'),
  Body: part(FloatingPanelBody, 'div'),
  Close: part(FloatingPanelClose, 'button'),
  Handle: FloatingPanelHandle,
  createHandle: createFloatingPanelHandle,
}
