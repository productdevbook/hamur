import { Component, viewChild } from '@angular/core'
import {
  MenuArrow,
  MenuBackdrop,
  MenuCheckboxItem,
  MenuCheckboxItemIndicator,
  MenuGroup,
  MenuGroupLabel,
  MenuHandle,
  MenuItem,
  MenuLinkItem,
  MenuList,
  MenuPopup,
  MenuPortal,
  MenuPositioner,
  MenuRadioGroup,
  MenuRadioItem,
  MenuRadioItemIndicator,
  MenuRoot,
  MenuSubmenuRoot,
  MenuSubmenuTrigger,
  MenuTrigger,
  MenuViewport,
  createMenuHandle,
  MenuClear,
  MenuEmpty,
  MenuFilterProvider,
  MenuInput,
  MenuSeparator,
} from '../../../../src/menu'
import { getFilter } from '@hamur/ui-dom'
import { PortalBridgeBase, TestNodes } from '../../adapter'
import type { PartDef } from '../../renderer'

/** Bridge for `Menu.Portal`: the directive is on an `ng-template`, so it needs a template. */
@Component({
  selector: 'base-ui-test-menu-portal',
  imports: [MenuPortal, TestNodes],
  providers: [{ provide: PortalBridgeBase, useExisting: MenuPortalBridge }],
  host: { style: 'display: contents' },
  template: `<ng-template
    hamurMenuPortal
    #portal="hamurMenuPortal"
    [keepMounted]="props().keepMounted"
    [container]="props().container"
    [className]="props().className"
    [styleFn]="styleFn()"
    [attrs]="attrs()"
    ><ng-container testNodes
  /></ng-template>`,
})
export class MenuPortalBridge extends PortalBridgeBase {
  private readonly portal = viewChild<MenuPortal>('portal')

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

const rootOutputs: PartDef['outputs'] = {
  onOpenChange: ['openChange', (event) => [event.open, event.details]],
  onOpenChangeComplete: ['openChangeComplete', (open) => [open]],
  onItemHighlighted: ['itemHighlighted', (event) => [event.item, event.details]],
}

const part = (directive: PartDef['directive'], tag: string, outputs: PartDef['outputs'] = {}) =>
  ({ kind: 'part', directive, tag, outputs }) satisfies PartDef

export const Menu = {
  Root: {
    kind: 'part',
    directive: MenuRoot,
    tag: 'div',
    outputs: rootOutputs,
    noElement: true,
  } satisfies PartDef,
  SubmenuRoot: {
    kind: 'part',
    directive: MenuSubmenuRoot,
    tag: 'div',
    outputs: rootOutputs,
    noElement: true,
  } satisfies PartDef,
  Trigger: part(MenuTrigger, 'button'),
  SubmenuTrigger: part(MenuSubmenuTrigger, 'div'),
  Portal: {
    kind: 'part',
    directive: MenuPortal,
    tag: 'div',
    outputs: {},
    template: MenuPortalBridge,
  } satisfies PartDef,
  Positioner: part(MenuPositioner, 'div'),
  Popup: part(MenuPopup, 'div'),
  Arrow: part(MenuArrow, 'div'),
  Backdrop: part(MenuBackdrop, 'div'),
  Viewport: part(MenuViewport, 'div'),
  List: part(MenuList, 'div'),
  Group: part(MenuGroup, 'div'),
  GroupLabel: part(MenuGroupLabel, 'div'),
  Item: part(MenuItem, 'div'),
  LinkItem: part(MenuLinkItem, 'a'),
  CheckboxItem: part(MenuCheckboxItem, 'div', {
    onCheckedChange: ['checkedChange', (event) => [event.checked, event.details]],
  }),
  CheckboxItemIndicator: part(MenuCheckboxItemIndicator, 'span'),
  RadioGroup: part(MenuRadioGroup, 'div', {
    onValueChange: ['valueChange', (event) => [event.value, event.details]],
  }),
  RadioItem: part(MenuRadioItem, 'div'),
  RadioItemIndicator: part(MenuRadioItemIndicator, 'span'),
  Handle: MenuHandle,
  createHandle: createMenuHandle,
  FilterProvider: {
    kind: 'part',
    directive: MenuFilterProvider,
    tag: 'div',
    outputs: { onValueChange: ['valueChange', (event) => [event.value, event.details]] },
    noElement: true,
  } satisfies PartDef,
  Input: part(MenuInput, 'input'),
  Empty: part(MenuEmpty, 'div'),
  Clear: part(MenuClear, 'button'),
  Separator: part(MenuSeparator, 'div'),
  useFilter: getFilter,
}
