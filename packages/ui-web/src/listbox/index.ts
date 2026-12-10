import {
  ListboxFieldLink,
  ListboxNameCheck,
  getListboxHiddenInputs,
  listboxPrimitive,
  listboxTags,
  listboxValueOf,
} from '@hamur/ui-dom/listbox'
import type { ListboxFlags, ListboxView } from '@hamur/ui-dom/listbox'
import { listForm } from '../internals/list-form'
import { defineParts } from '../internals/primitive'
import { groupRoot } from '../internals/field'
import {
  groupHooks,
  indicatorHooks,
  itemHooks,
  multipleEntries,
  named,
  withRootOptions,
} from '../internals/list'
import { ELEMENT_PREFIX } from '../internals/prefix'

const hidden = (view: { state: unknown; options: unknown }) => {
  const options = view.options as ListboxFlags
  return getListboxHiddenInputs({
    value: listboxValueOf(view.state as ListboxView, options),
    multiple: options.multiple,
    name: options.name,
    id: undefined,
    required: options.required,
    itemToStringValue: options.itemToStringValue,
  })
}

const parts = defineParts(listboxPrimitive, listboxTags, {
  formAssociated: true,
  form: listForm({
    main: 'input',
    write(view, input) {
      const { name, value, required } = hidden(view).input
      const options = view.options as ListboxFlags
      const set = (key: string, next: string | undefined) =>
        next === undefined ? input.removeAttribute(key) : input.setAttribute(key, next)
      set('name', name)
      set('form', options.form)
      input.value = value
      input.required = required
      input.disabled = options.disabled
      input.readOnly = options.readOnly
    },
    entries: (instance) =>
      multipleEntries(
        instance,
        (own) => listboxValueOf(own.state as ListboxView, own.options as ListboxFlags),
        (own) => (own.options as ListboxFlags).name,
      ),
  }),
  parts: {
    root: named(
      ListboxNameCheck,
      withRootOptions(
        groupRoot(ListboxFieldLink, {
          legend: true,
          roving: true,
          scoped: false,
          groupField: true,
        }),
      ),
    ),
    item: itemHooks,
    itemIndicator: indicatorHooks(`${ELEMENT_PREFIX}-listbox-item`),
    group: groupHooks(`${ELEMENT_PREFIX}-listbox-group-label`),
  },
})

/** An always visible list of options: `<hamur-listbox>` around `<hamur-listbox-item>`s. */
export const Listbox = {
  Root: parts.Root,
  Item: parts.Item,
  ItemIndicator: parts.ItemIndicator,
  ItemText: parts.ItemText,
  Empty: parts.Empty,
  Group: parts.Group,
  GroupLabel: parts.GroupLabel,
  Separator: parts.Separator,
}
