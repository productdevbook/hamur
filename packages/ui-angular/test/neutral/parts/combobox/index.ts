import { Component, signal, viewChild } from '@angular/core'
import { createComboboxItems, useComboboxFilter } from '../../../../src/combobox'
import {
  ComboboxRoot,
  ComboboxLabel,
  ComboboxValue,
  ComboboxInput,
  ComboboxInputGroup,
  ComboboxTrigger,
  ComboboxList,
  ComboboxStatus,
  ComboboxBackdrop,
  ComboboxPositioner,
  ComboboxPopup,
  ComboboxArrow,
  ComboboxIcon,
  ComboboxGroup,
  ComboboxGroupLabel,
  ComboboxItem,
  ComboboxItemIndicator,
  ComboboxChips,
  ComboboxChip,
  ComboboxChipRemove,
  ComboboxRow,
  ComboboxEmpty,
  ComboboxClear,
  ComboboxSeparator,
  ComboboxPortal,
} from '../../../../src/combobox'
import { COMBOBOX_GROUP_COLLECTION, COMBOBOX_ROOT } from '../../../../src/combobox/context'
import { PortalBridgeBase, TestNodes, currentHostInjector } from '../../adapter'
import type { HostDef, PartDef } from '../../renderer'
import { useSignalValue } from '../../signalHook'

/** Bridge for `Combobox.Portal`: the directive is on an `ng-template`, so it needs a template. */
@Component({
  selector: 'base-ui-test-combobox-portal',
  imports: [ComboboxPortal, TestNodes],
  providers: [{ provide: PortalBridgeBase, useExisting: ComboboxPortalBridge }],
  host: { style: 'display: contents' },
  template: `<ng-template
    hamurComboboxPortal
    #portal="hamurComboboxPortal"
    [keepMounted]="props().keepMounted"
    [container]="props().container"
    [className]="props().className"
    [styleFn]="styleFn()"
    [attrs]="attrs()"
    ><ng-container testNodes
  /></ng-template>`,
})
export class ComboboxPortalBridge extends PortalBridgeBase {
  private readonly portal = viewChild<ComboboxPortal>('portal')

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

/** `Combobox.useFilteredItems` for a function component of a test file. */
function useFilteredItems() {
  const injector = currentHostInjector()
  return useSignalValue(injector.get(COMBOBOX_ROOT).filteredItems, injector) as any[]
}

export const Combobox = {
  Root: {
    kind: 'part',
    directive: ComboboxRoot,
    tag: 'div',
    outputs: {
      onValueChange: ['valueChange', (event) => [event.value, event.details]],
      onOpenChange: ['openChange', (event) => [event.open, event.details]],
      onOpenChangeComplete: ['openChangeComplete', (open) => [open]],
      onInputValueChange: ['inputValueChange', (event) => [event.value, event.details]],
      onItemHighlighted: ['itemHighlighted', (event) => [event.value, event.details]],
    },
    noElement: true,
  } satisfies PartDef,
  Label: part(ComboboxLabel, 'div'),
  Value: part(ComboboxValue, 'span'),
  Input: part(ComboboxInput, 'input'),
  InputGroup: part(ComboboxInputGroup, 'div'),
  Trigger: part(ComboboxTrigger, 'button'),
  List: part(ComboboxList, 'div'),
  Status: part(ComboboxStatus, 'div'),
  Backdrop: part(ComboboxBackdrop, 'div'),
  Positioner: part(ComboboxPositioner, 'div'),
  Popup: part(ComboboxPopup, 'div'),
  Arrow: part(ComboboxArrow, 'div'),
  Icon: part(ComboboxIcon, 'span'),
  Group: part(ComboboxGroup, 'div'),
  GroupLabel: part(ComboboxGroupLabel, 'div'),
  Item: part(ComboboxItem, 'div'),
  ItemIndicator: part(ComboboxItemIndicator, 'span'),
  Chips: part(ComboboxChips, 'div'),
  Chip: part(ComboboxChip, 'div'),
  ChipRemove: part(ComboboxChipRemove, 'button'),
  Row: part(ComboboxRow, 'div'),
  Empty: part(ComboboxEmpty, 'div'),
  Clear: part(ComboboxClear, 'button'),
  Separator: part(ComboboxSeparator, 'div'),
  Portal: {
    kind: 'part',
    directive: ComboboxPortal,
    tag: 'div',
    outputs: {},
    template: ComboboxPortalBridge,
  } satisfies PartDef,
  Collection: { kind: 'host', fn: CollectionHost } satisfies HostDef,
  useFilter: useComboboxFilter,
  useFilteredItems,
  createItems: createComboboxItems,
}

export * as ComboboxInputDataAttributes from '../../../../../../tests/ui-upstream/react/src/combobox/input/ComboboxInputDataAttributes'
export * as ComboboxInputGroupDataAttributes from '../../../../../../tests/ui-upstream/react/src/combobox/input-group/ComboboxInputGroupDataAttributes'
export * as ComboboxTriggerDataAttributes from '../../../../../../tests/ui-upstream/react/src/combobox/trigger/ComboboxTriggerDataAttributes'
export * as ComboboxBackdropDataAttributes from '../../../../../../tests/ui-upstream/react/src/combobox/backdrop/ComboboxBackdropDataAttributes'
export * as ComboboxPositionerCssVariables from '../../../../../../tests/ui-upstream/react/src/combobox/positioner/ComboboxPositionerCssVars'
export * as ComboboxPositionerDataAttributes from '../../../../../../tests/ui-upstream/react/src/combobox/positioner/ComboboxPositionerDataAttributes'
export * as ComboboxPopupDataAttributes from '../../../../../../tests/ui-upstream/react/src/combobox/popup/ComboboxPopupDataAttributes'
export * as ComboboxArrowDataAttributes from '../../../../../../tests/ui-upstream/react/src/combobox/arrow/ComboboxArrowDataAttributes'
export * as ComboboxItemDataAttributes from '../../../../../../tests/ui-upstream/react/src/combobox/item/ComboboxItemDataAttributes'
export * as ComboboxItemIndicatorDataAttributes from '../../../../../../tests/ui-upstream/react/src/combobox/item-indicator/ComboboxItemIndicatorDataAttributes'
export * as ComboboxClearDataAttributes from '../../../../../../tests/ui-upstream/react/src/combobox/clear/ComboboxClearDataAttributes'
export * as ComboboxSeparatorDataAttributes from '../../../../../../tests/ui-upstream/react/src/separator/SeparatorDataAttributes'
