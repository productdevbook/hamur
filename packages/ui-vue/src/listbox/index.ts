import { computed, h, onBeforeUnmount, onMounted, onUpdated } from 'vue'
import type { VNode } from 'vue'
import { handleHiddenInputInvalid, styleToString } from '@hamur/ui-core'
import type { FieldRootState, ListboxOrientation } from '@hamur/ui-core'
import {
  ListboxFieldLink,
  ListboxNameCheck,
  getListboxHiddenInputs,
  isListboxValueSelected,
  listboxPrimitive,
  listboxTags,
  listboxValueOf,
} from '@hamur/ui-dom/listbox'
import type { ListboxApi, ListboxFlags } from '@hamur/ui-dom/listbox'
import { createVirtualizerHost } from '@hamur/ui-dom/virtualizer-host'
import { visuallyHiddenInput, visuallyHiddenInputPinned } from '@hamur/ui-utils/visuallyHidden'
import { useBaseUiId, useFieldContext, useFieldsetContext, useLabelableContext } from '../internals'
import { createParts } from '../primitive'
import type { RootCapability } from '../primitive'
import { groupControl, useSelect } from '../primitive-form'
import { toVueProps } from '../useRender'
import { getHiddenInputType } from '../valuePopup'
import { provideVirtualizerHost } from '../virtualizer/host'
import {
  listGroupLabelLife,
  listGroupLife,
  listIndicatorLife,
  listItemLife,
  withProps,
} from './lives'

export interface ListboxRootState extends FieldRootState {
  readOnly: boolean
  required: boolean
  multiple: boolean
  orientation: ListboxOrientation
  empty: boolean
}

export interface ListboxItemState {
  disabled: boolean
  selected: boolean
  highlighted: boolean
}

export const ListboxRootDataAttributes = {
  disabled: 'data-disabled',
  readOnly: 'data-readonly',
  required: 'data-required',
  multiple: 'data-multiple',
  orientation: 'data-orientation',
  empty: 'data-empty',
} as const

export const ListboxItemDataAttributes = {
  selected: 'data-selected',
  highlighted: 'data-highlighted',
  disabled: 'data-disabled',
} as const

export const ListboxSeparatorDataAttributes = { orientation: 'data-orientation' } as const

const group = groupControl(ListboxFieldLink, { legend: true, roving: true, scoped: false })

/**
 * The list is its Field's control (`groupControl`); the root renders the hidden inputs a form
 * reads and shares its Virtualizer registry with a `Virtualizer` among its children.
 */
const listboxRoot: RootCapability = {
  ...group,
  setup(instance, props, attrs, expose, sync) {
    const field = useFieldContext()
    const labelable = useLabelableContext()
    const fieldset = useFieldsetContext()
    const generated = useBaseUiId().value
    const id = () => (attrs.id as string | undefined) ?? generated
    const idAttrs = new Proxy(attrs, {
      get: (target, name, receiver) => (name === 'id' ? id() : Reflect.get(target, name, receiver)),
    })
    const control = group.setup(instance, props, idAttrs, expose, sync)
    const api = instance.api as unknown as ListboxApi
    const value = useSelect(instance, (view) => listboxValueOf(view.state, view.options))
    let root: Element | undefined
    expose({
      get $el() {
        return root ?? null
      },
    })
    provideVirtualizerHost(
      createVirtualizerHost({
        componentName: 'Listbox',
        itemAria: 'set',
        registry: api.virtualizer,
      }),
      () => ({
        collection: (props.items as unknown[]) ?? [],
        groups: null,
        activeItem: null,
        columns: null,
      }),
    )
    const nameCheck = new ListboxNameCheck()
    const checkName = () =>
      nameCheck.check(
        labelable.labelId.value ??
          fieldset?.legendId.value ??
          attrs['aria-labelledby'] ??
          attrs['aria-label'],
      )
    onMounted(checkName)
    onUpdated(checkName)
    onBeforeUnmount(() => nameCheck.dispose())
    const { validation } = field
    const setHiddenInput = (element: any) => {
      validation.inputRef.current = element
      const ref = props.inputRef as ListboxFlags['inputRef'] as any
      if (typeof ref === 'function') ref(element)
      else if (ref) ref.current = element
    }
    return {
      ...control,
      element: (element) => void (root = element),
      after() {
        const multiple = Boolean(props.multiple)
        const required = Boolean(props.required)
        const disabled = Boolean(field.disabled.value || props.disabled)
        const name = field.name.value ?? (props.name as string | undefined)
        const hidden = getListboxHiddenInputs({
          value: value.value,
          multiple,
          name,
          id: id(),
          required,
          itemToStringValue: props.itemToStringValue as never,
        })
        const form = props.form as string | undefined
        const { onChange: _onChange, ...rest } = toVueProps(
          validation.getValidationProps(disabled, {
            onFocus() {
              api.focusTabStop()
            },
          }),
        )
        const nodes: VNode[] = [
          h('input', {
            ...rest,
            id: hidden.input.id,
            form,
            name: hidden.input.name,
            type: getHiddenInputType(field.provided, name, undefined, required, props.inputRef),
            value: hidden.input.value,
            disabled,
            required: hidden.input.required,
            readonly: Boolean(props.readOnly),
            ref: setHiddenInput,
            style: styleToString(
              (name ? visuallyHiddenInput : visuallyHiddenInputPinned) as Record<string, unknown>,
            ),
            onInvalid: handleHiddenInputInvalid,
            tabindex: -1,
            'aria-hidden': true,
          }),
        ]
        for (const entry of hidden.entries) {
          nodes.push(
            h('input', {
              key: entry.key,
              type: 'hidden',
              form,
              name: entry.name,
              value: entry.value,
              disabled,
            }),
          )
        }
        return nodes
      },
    }
  },
}

const selectedOf = (instance: { state: unknown; options: unknown }) => (value: () => unknown) => {
  const selection = useSelect(instance as never, (view) => ({
    selected: listboxValueOf(view.state, view.options),
    state: view.state,
    options: view.options,
  }))
  return computed(() =>
    isListboxValueSelected(
      selection.value.state as never,
      selection.value.options as never,
      value(),
      selection.value.selected,
    ),
  )
}

const parts = createParts(listboxPrimitive, listboxTags, listboxRoot, {
  item: listItemLife(),
  group: listGroupLife,
  groupLabel: listGroupLabelLife('Listbox'),
  itemIndicator: (instance, props, attrs, element, expose) =>
    listIndicatorLife('Listbox', selectedOf(instance))(instance, props, attrs, element, expose),
})

/**
 * Groups all parts of an always visible list of options.
 * Renders a `<div>` element.
 */
export const ListboxRoot = parts.Root

/** An individual option in the listbox. Renders a `<div>` element. */
export const ListboxItem = parts.Item

/** Indicates whether the listbox item is selected. Renders a `<span>` element. */
export const ListboxItemIndicator = parts.ItemIndicator

/** A text label of the listbox item. Renders a `<div>` element. */
export const ListboxItemText = parts.ItemText

/** Content shown while the listbox has no items. Renders a `<div>` element. */
export const ListboxEmpty = parts.Empty

/** Groups related listbox items with the corresponding label. Renders a `<div>` element. */
export const ListboxGroup = parts.Group

/** An accessible label that is automatically associated with its parent group. */
export const ListboxGroupLabel = parts.GroupLabel

/** A separator between listbox items, which needs no Listbox around it. Renders a `<div>` element. */
export const ListboxSeparator = createParts(
  listboxPrimitive,
  { separator: listboxTags.separator },
  undefined,
  undefined,
  true,
).Separator

export const Listbox = {
  Root: ListboxRoot,
  Item: ListboxItem,
  ItemIndicator: ListboxItemIndicator,
  ItemText: ListboxItemText,
  Empty: ListboxEmpty,
  Group: ListboxGroup,
  GroupLabel: ListboxGroupLabel,
  Separator: ListboxSeparator,
}

export { withProps }
