import { Component, signal, viewChild } from '@angular/core'
import {
  MentionInputArrow,
  MentionInputEmpty,
  MentionInputGroup,
  MentionInputGroupLabel,
  MentionInputItem,
  MentionInputList,
  MentionInputPopup,
  MentionInputPortal,
  MentionInputPositioner,
  MentionInputRow,
  MentionInputSeparator,
} from '../../../../src/mention-input'
import { COMBOBOX_GROUP_COLLECTION, COMBOBOX_ROOT } from '../../../../src/combobox/context'
import { PortalBridgeBase, TestNodes, currentHostInjector } from '../../adapter'
import type { HostDef, PartDef } from '../../renderer'
import { useSignalValue } from '../../signalHook'

/** Bridge for `Combobox.Portal`: the directive is on an `ng-template`, so it needs a template. */
@Component({
  selector: 'base-ui-test-mention-input-portal',
  imports: [MentionInputPortal, TestNodes],
  providers: [{ provide: PortalBridgeBase, useExisting: MentionInputPortalBridge }],
  host: { style: 'display: contents' },
  template: `<ng-template
    hamurMentionInputPortal
    #portal="hamurMentionInputPortal"
    [keepMounted]="props().keepMounted"
    [container]="props().container"
    [className]="props().className"
    [styleFn]="styleFn()"
    [attrs]="attrs()"
    ><ng-container testNodes
  /></ng-template>`,
})
export class MentionInputPortalBridge extends PortalBridgeBase {
  private readonly portal = viewChild<MentionInputPortal>('portal')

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

const NO_GROUP = signal(null)

/** `Combobox.Collection`: renders `children` for each item the list shows (or the group's). */
function CollectionHost(props: { children: (item: any, index: number) => unknown }) {
  const injector = currentHostInjector()
  const context = injector.get(COMBOBOX_ROOT)
  const group = injector.get(COMBOBOX_GROUP_COLLECTION, null)
  const groupItems = useSignalValue(group ?? NO_GROUP, injector) as any[] | null | undefined
  const filtered = useSignalValue(context.filteredItems, injector) as any[]
  // A group whose inputs are not bound yet shows nothing.
  const items = group && groupItems === undefined ? [] : (groupItems ?? filtered)
  return items.map(props.children)
}

/** The parts the Mention Input shares with the Combobox. */
export const MentionInputCombobox = {
  Positioner: part(MentionInputPositioner, 'div'),
  Popup: part(MentionInputPopup, 'div'),
  Arrow: part(MentionInputArrow, 'div'),
  Group: part(MentionInputGroup, 'div'),
  GroupLabel: part(MentionInputGroupLabel, 'div'),
  Item: part(MentionInputItem, 'div'),
  List: part(MentionInputList, 'div'),
  Row: part(MentionInputRow, 'div'),
  Empty: part(MentionInputEmpty, 'div'),
  Separator: part(MentionInputSeparator, 'div'),
  Portal: {
    kind: 'part',
    directive: MentionInputPortal,
    tag: 'div',
    outputs: {},
    template: MentionInputPortalBridge,
  } satisfies PartDef,
  Collection: { kind: 'host', fn: CollectionHost } satisfies HostDef,
}
