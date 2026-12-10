import { SelectFieldLink, selectPrimitive, selectTags, selectValueOf } from '@hamur/ui-dom/select'
import type { SelectView } from '@hamur/ui-dom/select'
import type { SelectRuntime } from '@hamur/ui-dom/popups/selectRuntime'
import { hasSelectedValue } from '@hamur/ui-core'
import { listForm } from '../internals/list-form'
import { groupRoot } from '../internals/field'
import {
  controlHooks,
  groupHooks,
  indicatorHooks,
  itemHooks,
  labelHooks,
  multipleEntries,
  valueHooks,
  withRootOptions,
} from '../internals/list'
import { definePopup } from '../internals/popup'
import { ELEMENT_PREFIX } from '../internals/prefix'
import { enableActions } from '@hamur/ui-core/action'

enableActions()

type Props = Record<string, any>

const valueOf = (instance: { state: unknown; options: unknown }) =>
  selectValueOf(instance.state as SelectView, instance.options as never)

const parts = definePopup(selectPrimitive, selectTags, {
  formAssociated: true,
  form: listForm({
    slots: ['input'],
    main: 'input',
    entries: (instance) =>
      multipleEntries(
        instance,
        (own) => ((own.options as Props).multiple ? valueOf(own) : undefined),
        (own) => (own.options as Props).name,
      ),
  }),
  parts: {
    root: withRootOptions(
      groupRoot(SelectFieldLink, {
        groupField: true,
        scoped: false,
        label: `${ELEMENT_PREFIX}-select-label`,
      }),
      `${ELEMENT_PREFIX}-select`,
    ),
    trigger: controlHooks(`${ELEMENT_PREFIX}-select`),
    item: itemHooks,
    itemIndicator: indicatorHooks(`${ELEMENT_PREFIX}-select-item`),
    label: labelHooks(undefined, (instance) =>
      (instance.api as unknown as SelectRuntime).triggerElement(),
    ),
    group: groupHooks(`${ELEMENT_PREFIX}-select-group-label`),
    value: valueHooks((state, options) => {
      const { multiple, itemToStringValue } = options
      const value = selectValueOf(state, options as never)
      return {
        value,
        multiple: Boolean(multiple),
        filled: hasSelectedValue(value, multiple ? 'multiple' : 'single', itemToStringValue),
      }
    }),
  },
})

/** A button that opens a popup of options: `<hamur-select>` and its parts. */
export const Select: Omit<typeof parts, 'Input'> = {
  Root: parts.Root,
  Label: parts.Label,
  Trigger: parts.Trigger,
  Value: parts.Value,
  Icon: parts.Icon,
  Portal: parts.Portal,
  Backdrop: parts.Backdrop,
  Positioner: parts.Positioner,
  Popup: parts.Popup,
  Arrow: parts.Arrow,
  List: parts.List,
  Item: parts.Item,
  ItemText: parts.ItemText,
  ItemIndicator: parts.ItemIndicator,
  ScrollUpArrow: parts.ScrollUpArrow,
  ScrollDownArrow: parts.ScrollDownArrow,
  Group: parts.Group,
  GroupLabel: parts.GroupLabel,
  Separator: parts.Separator,
}

export const SelectSeparatorDataAttributes = { orientation: 'data-orientation' } as const
