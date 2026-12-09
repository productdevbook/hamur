import { Component, viewChild } from '@angular/core'
import {
  NavigationMenuArrow,
  NavigationMenuBackdrop,
  NavigationMenuContent,
  NavigationMenuIcon,
  NavigationMenuItem,
  NavigationMenuLink,
  NavigationMenuList,
  NavigationMenuPopup,
  NavigationMenuPortal,
  NavigationMenuPositioner,
  NavigationMenuRoot,
  NavigationMenuTrigger,
  NavigationMenuViewport,
} from '../../../../src/navigation-menu'
import { PortalBridgeBase, TestNodes } from '../../adapter'
import type { PartDef } from '../../renderer'

/** Bridge for `NavigationMenu.Portal`: the directive is on an `ng-template`, so it needs a template. */
@Component({
  selector: 'base-ui-test-navigation-menu-portal',
  imports: [NavigationMenuPortal, TestNodes],
  providers: [{ provide: PortalBridgeBase, useExisting: NavigationMenuPortalBridge }],
  host: { style: 'display: contents' },
  template: `<ng-template
    hamurNavigationMenuPortal
    #portal="hamurNavigationMenuPortal"
    [keepMounted]="props().keepMounted"
    [container]="props().container"
    [className]="props().className"
    [styleFn]="styleFn()"
    [attrs]="attrs()"
    ><ng-container testNodes
  /></ng-template>`,
})
export class NavigationMenuPortalBridge extends PortalBridgeBase {
  private readonly portal = viewChild<NavigationMenuPortal>('portal')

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

const part = (directive: unknown, tag: string, extra: object = {}) =>
  ({ kind: 'part', directive, tag, outputs: {}, ...extra }) as PartDef

export const NavigationMenu = {
  Root: part(NavigationMenuRoot, 'nav', {
    outputs: {
      onValueChange: ['valueChange', (event: any) => [event.value, event.details]],
      onOpenChangeComplete: ['openChangeComplete', (open: boolean) => [open]],
    },
  }),
  List: part(NavigationMenuList, 'ul'),
  Item: part(NavigationMenuItem, 'li'),
  Trigger: part(NavigationMenuTrigger, 'button'),
  Content: part(NavigationMenuContent, 'div'),
  Link: part(NavigationMenuLink, 'a'),
  Icon: part(NavigationMenuIcon, 'span'),
  Portal: part(NavigationMenuPortal, 'div', { template: NavigationMenuPortalBridge }),
  Positioner: part(NavigationMenuPositioner, 'div'),
  Popup: part(NavigationMenuPopup, 'nav'),
  Viewport: part(NavigationMenuViewport, 'div'),
  Backdrop: part(NavigationMenuBackdrop, 'div'),
  Arrow: part(NavigationMenuArrow, 'div'),
}
