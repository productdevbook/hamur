import { Component, viewChild } from '@angular/core'
import {
  SelectArrow,
  SelectBackdrop,
  SelectGroup,
  SelectGroupLabel,
  SelectIcon,
  SelectItem,
  SelectItemIndicator,
  SelectItemText,
  SelectLabel,
  SelectList,
  SelectPopup,
  SelectPortal,
  SelectPositioner,
  SelectRoot,
  SelectScrollDownArrow,
  SelectScrollUpArrow,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
} from '../../../../src/select'
import { PortalBridgeBase, TestNodes } from '../../adapter'
import type { PartDef } from '../../renderer'

/** Bridge for `Select.Portal`: the directive is on an `ng-template`, so it needs a template. */
@Component({
  selector: 'base-ui-test-select-portal',
  imports: [SelectPortal, TestNodes],
  providers: [{ provide: PortalBridgeBase, useExisting: SelectPortalBridge }],
  host: { style: 'display: contents' },
  template: `<ng-template
    hamurSelectPortal
    #portal="hamurSelectPortal"
    [container]="props().container"
    [className]="props().className"
    [styleFn]="styleFn()"
    [attrs]="attrs()"
    ><ng-container testNodes
  /></ng-template>`,
})
export class SelectPortalBridge extends PortalBridgeBase {
  private readonly portal = viewChild<SelectPortal>('portal')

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

const part = (directive: PartDef['directive'], tag: string, outputs: PartDef['outputs'] = {}) =>
  ({ kind: 'part', directive, tag, outputs }) satisfies PartDef

export const Select = {
  Root: {
    kind: 'part',
    directive: SelectRoot,
    tag: 'div',
    outputs: {
      onValueChange: ['valueChange', (event) => [event.value, event.details]],
      onOpenChange: ['openChange', (event) => [event.open, event.details]],
      onOpenChangeComplete: ['openChangeComplete', (open) => [open]],
    },
    noElement: true,
  } satisfies PartDef,
  Label: part(SelectLabel, 'div'),
  Trigger: part(SelectTrigger, 'button'),
  Value: part(SelectValue, 'span'),
  Icon: part(SelectIcon, 'span'),
  Portal: {
    kind: 'part',
    directive: SelectPortal,
    tag: 'div',
    outputs: {},
    template: SelectPortalBridge,
  } satisfies PartDef,
  Backdrop: part(SelectBackdrop, 'div'),
  Positioner: part(SelectPositioner, 'div'),
  Popup: part(SelectPopup, 'div'),
  List: part(SelectList, 'div'),
  Item: part(SelectItem, 'div'),
  ItemIndicator: part(SelectItemIndicator, 'span'),
  ItemText: part(SelectItemText, 'div'),
  Arrow: part(SelectArrow, 'div'),
  ScrollUpArrow: part(SelectScrollUpArrow, 'div'),
  ScrollDownArrow: part(SelectScrollDownArrow, 'div'),
  Group: part(SelectGroup, 'div'),
  GroupLabel: part(SelectGroupLabel, 'div'),
  Separator: part(SelectSeparator, 'div'),
}

export * as SelectTriggerDataAttributes from '../../../../../../tests/ui-upstream/react/src/select/trigger/SelectTriggerDataAttributes'
export * as SelectValueDataAttributes from '../../../../../../tests/ui-upstream/react/src/select/value/SelectValueDataAttributes'
export * as SelectIconDataAttributes from '../../../../../../tests/ui-upstream/react/src/select/icon/SelectIconDataAttributes'
export * as SelectBackdropDataAttributes from '../../../../../../tests/ui-upstream/react/src/select/backdrop/SelectBackdropDataAttributes'
export * as SelectPositionerCssVariables from '../../../../../../tests/ui-upstream/react/src/select/positioner/SelectPositionerCssVars'
export * as SelectPositionerDataAttributes from '../../../../../../tests/ui-upstream/react/src/select/positioner/SelectPositionerDataAttributes'
export * as SelectPopupDataAttributes from '../../../../../../tests/ui-upstream/react/src/select/popup/SelectPopupDataAttributes'
export * as SelectItemDataAttributes from '../../../../../../tests/ui-upstream/react/src/select/item/SelectItemDataAttributes'
export * as SelectItemIndicatorDataAttributes from '../../../../../../tests/ui-upstream/react/src/select/item-indicator/SelectItemIndicatorDataAttributes'
export * as SelectArrowDataAttributes from '../../../../../../tests/ui-upstream/react/src/select/arrow/SelectArrowDataAttributes'
export * as SelectScrollDownArrowDataAttributes from '../../../../../../tests/ui-upstream/react/src/select/scroll-down-arrow/SelectScrollDownArrowDataAttributes'
export * as SelectScrollUpArrowDataAttributes from '../../../../../../tests/ui-upstream/react/src/select/scroll-up-arrow/SelectScrollUpArrowDataAttributes'
export * as SelectSeparatorDataAttributes from '../../../../../../tests/ui-upstream/react/src/separator/SeparatorDataAttributes'
