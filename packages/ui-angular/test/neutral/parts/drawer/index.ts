import { Component, viewChild } from '@angular/core'
import {
  DrawerBackdrop,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerHandle,
  DrawerIndent,
  DrawerIndentBackground,
  DrawerPopup,
  DrawerPortal,
  DrawerProvider,
  DrawerRoot,
  DrawerSwipeArea,
  DrawerTitle,
  DrawerTrigger,
  DrawerViewport,
  DrawerVirtualKeyboardProvider,
  createDrawerHandle,
} from '../../../../src/drawer'
import { PortalBridgeBase, TestNodes } from '../../adapter'
import type { PartDef } from '../../renderer'

/** Bridge for `Drawer.Portal`: the directive is on an `ng-template`, so it needs a template. */
@Component({
  selector: 'base-ui-test-drawer-portal',
  imports: [DrawerPortal, TestNodes],
  providers: [{ provide: PortalBridgeBase, useExisting: DrawerPortalBridge }],
  host: { style: 'display: contents' },
  template: `<ng-template
    hamurDrawerPortal
    #portal="hamurDrawerPortal"
    [keepMounted]="props().keepMounted"
    [container]="props().container"
    [className]="props().className"
    [styleFn]="styleFn()"
    [attrs]="attrs()"
    ><ng-container testNodes
  /></ng-template>`,
})
export class DrawerPortalBridge extends PortalBridgeBase {
  private readonly portal = viewChild<DrawerPortal>('portal')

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
  onSnapPointChange: ['snapPointChange', (event) => [event.snapPoint, event.details]],
}

export const Drawer = {
  Provider: {
    kind: 'part',
    directive: DrawerProvider,
    tag: 'div',
    outputs: {},
    noElement: true,
  } satisfies PartDef,
  Root: {
    kind: 'part',
    directive: DrawerRoot,
    tag: 'div',
    outputs: openChange,
    noElement: true,
  } satisfies PartDef,
  Trigger: { kind: 'part', directive: DrawerTrigger, tag: 'button', outputs: {} } satisfies PartDef,
  Portal: {
    kind: 'part',
    directive: DrawerPortal,
    tag: 'div',
    outputs: {},
    template: DrawerPortalBridge,
  } satisfies PartDef,
  Backdrop: { kind: 'part', directive: DrawerBackdrop, tag: 'div', outputs: {} } satisfies PartDef,
  Viewport: { kind: 'part', directive: DrawerViewport, tag: 'div', outputs: {} } satisfies PartDef,
  Popup: { kind: 'part', directive: DrawerPopup, tag: 'div', outputs: {} } satisfies PartDef,
  VirtualKeyboardProvider: {
    kind: 'part',
    directive: DrawerVirtualKeyboardProvider,
    tag: 'div',
    outputs: {},
    noElement: true,
  } satisfies PartDef,
  Content: { kind: 'part', directive: DrawerContent, tag: 'div', outputs: {} } satisfies PartDef,
  SwipeArea: {
    kind: 'part',
    directive: DrawerSwipeArea,
    tag: 'div',
    outputs: {},
  } satisfies PartDef,
  Indent: { kind: 'part', directive: DrawerIndent, tag: 'div', outputs: {} } satisfies PartDef,
  IndentBackground: {
    kind: 'part',
    directive: DrawerIndentBackground,
    tag: 'div',
    outputs: {},
  } satisfies PartDef,
  Title: { kind: 'part', directive: DrawerTitle, tag: 'h2', outputs: {} } satisfies PartDef,
  Description: {
    kind: 'part',
    directive: DrawerDescription,
    tag: 'p',
    outputs: {},
  } satisfies PartDef,
  Close: { kind: 'part', directive: DrawerClose, tag: 'button', outputs: {} } satisfies PartDef,
  Handle: DrawerHandle,
  createHandle: createDrawerHandle,
}

export * as DrawerBackdropDataAttributes from '../../../../../../tests/ui-upstream/react/src/drawer/backdrop/DrawerBackdropDataAttributes'
export * as DrawerPopupDataAttributes from '../../../../../../tests/ui-upstream/react/src/drawer/popup/DrawerPopupDataAttributes'
export * as DrawerSwipeAreaDataAttributes from '../../../../../../tests/ui-upstream/react/src/drawer/swipe-area/DrawerSwipeAreaDataAttributes'
export * as DrawerViewportDataAttributes from '../../../../../../tests/ui-upstream/react/src/drawer/viewport/DrawerViewportDataAttributes'
export * as DrawerTriggerDataAttributes from '../../../../../../tests/ui-upstream/react/src/dialog/trigger/DialogTriggerDataAttributes'
export * as DrawerCloseDataAttributes from '../../../../../../tests/ui-upstream/react/src/dialog/close/DialogCloseDataAttributes'
export * as DrawerBackdropCssVariables from '../../../../../../tests/ui-upstream/react/src/drawer/backdrop/DrawerBackdropCssVars'
export * as DrawerPopupCssVariables from '../../../../../../tests/ui-upstream/react/src/drawer/popup/DrawerPopupCssVars'
export * as DrawerViewportCssVariables from '../../../../../../tests/ui-upstream/react/src/drawer/viewport/DrawerViewportCssVars'
