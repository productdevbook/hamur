import { Component, Directive, viewChild } from '@angular/core'
import type { Type } from '@angular/core'
import { PortalBridgeBase, TestNodes } from '../../adapter'
import type { PartDef } from '../../renderer'

interface PopoverBasedPortal {
  readonly portal: { readonly element: HTMLElement | undefined }
}

@Directive()
abstract class PopoverBasedBridgeBase extends PortalBridgeBase {
  private readonly portal = viewChild<PopoverBasedPortal>('portal')

  constructor() {
    super()
    this.portalElement = () => this.portal()?.portal.element
  }
}

/**
 * The `Portal` part of a picker that runs on the Popover base (`internals/popoverBase*`): its own
 * directive on an `ng-template`, so it needs a bridge that renders that directive and not the
 * Popover's.
 */
export function popoverBasedPortal(
  directive: Type<PopoverBasedPortal>,
  attribute: string,
  name: string,
): PartDef {
  class Bridge extends PopoverBasedBridgeBase {
    styleFn() {
      const style = this.props().style
      return typeof style === 'function' ? style : style ? () => style : undefined
    }

    attrs() {
      const { keepMounted, container, className, style, ...rest } = this.props()
      return rest
    }
  }
  Object.defineProperty(Bridge, 'name', { value: `${name}PortalBridge` })
  Component({
    selector: `base-ui-test-${attribute}-bridge`,
    imports: [directive, TestNodes],
    providers: [{ provide: PortalBridgeBase, useExisting: Bridge }],
    host: { style: 'display: contents' },
    template: `<ng-template
      ${attribute}
      #portal="${attribute}"
      [keepMounted]="props().keepMounted"
      [container]="props().container"
      [className]="props().className"
      [styleFn]="styleFn()"
      [attrs]="attrs()"
      ><ng-container testNodes
    /></ng-template>`,
  })(Bridge)
  return { kind: 'part', directive, tag: 'div', outputs: {}, template: Bridge } as PartDef
}
