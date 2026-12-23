/**
 * The Combobox and the Autocomplete on web: one set of hooks over `comboboxKind` and
 * `autocompleteKind`. The root is form-associated and is its Field's control through its link; the
 * hidden input is a detached one, and a multiple value's entries go to the form besides it.
 */
import {
  createCollatorItemFilter,
  createItemCollection,
  createSingleSelectionCollatorFilter,
  hasComboboxValue,
} from '@hamur/ui-core'
import { getFilter } from '@hamur/ui-dom'
import type { Filter, GetFilterParameters } from '@hamur/ui-dom'
import { error } from '@hamur/ui-utils/error'
import { ComboboxFieldLink } from '@hamur/ui-dom/combobox-primitive'
import type { ComboboxKind } from '@hamur/ui-dom/combobox-primitive'
import type { AnyInstance, Primitive } from '@hamur/ui-core/primitive/index'
import type { ComboboxRuntime } from '@hamur/ui-dom/popups/comboboxRuntime'
import { groupRoot } from './field'
import { LABELABLE, contextOf, followContext } from './form'
import { listForm } from './list-form'
import type { Labelable } from './field'
import {
  filteredList,
  groupHooks,
  indicatorHooks,
  itemHooks,
  controlIdOf,
  emptyHooks,
  keyedHooks,
  labelHooks,
  liveHooks,
  withRootOptions,
  multipleEntries,
  valueHooks,
} from './list'
import { definePopup } from './popup'
import type { DefineOptions, Elements, PartHooks, Tags } from './primitive'
import { textControl } from './text'

type Props = Record<string, any>

/** An input inside the popup is not the Field's control; the Field's label names the one outside. */
export const comboboxInput = (prefix: string, rootTag: string): PartHooks => ({
  ...textControl,
  options(host) {
    const labelable = contextOf(host, LABELABLE)?.value as Labelable | undefined
    const inside = Boolean(host.closest(`${prefix}-positioner`))
    const control = host.firstElementChild
    if (!inside && control && !control.id) control.id = controlIdOf(host, rootTag) ?? ''
    return {
      insidePopup: inside,
      fieldLabelId: labelable?.labelId,
    }
  },
  bind(element, instance, part) {
    const stopText = textControl.bind!(element, instance, part)
    const stopLabel = followContext(part.host, LABELABLE, part.refresh)
    return () => {
      stopLabel()
      ;(stopText as (() => void) | undefined)?.()
    }
  },
})

export function defineCombobox<P extends Primitive, const T extends Tags<P>>(
  primitive: P,
  tags: T,
  kind: ComboboxKind,
  prefix: string,
  extra: DefineOptions['parts'] = {},
  command?: {
    names: NonNullable<DefineOptions['names']>
    root(base: PartHooks): PartHooks
    /** What the root's renderer carries besides the popup layer's. */
    renderer?: (host: Element, renderer: Props) => object
    /** Whether the Field's control id is the root's (`groupRoot`'s `labelableId`). */
    labelableId?: boolean
    /** The element of the form's detached input. */
    hiddenTag?: 'textarea'
  },
): Elements<P, T> {
  const rootTag = command?.names.root ?? prefix
  class Link extends ComboboxFieldLink {
    constructor(instance: AnyInstance) {
      super(instance, kind)
    }
  }
  const mode = (options: Props) => kind.selectionMode(options)
  return definePopup(primitive, tags, {
    names: command?.names,
    renderer: command?.renderer,
    formAssociated: true,
    form: listForm({
      slots: ['hiddenInput'],
      main: 'hiddenInput',
      tag: command?.hiddenTag,
      entries: (instance) =>
        multipleEntries(
          instance,
          (own) =>
            mode(own.options as Props) === 'multiple'
              ? kind.selected(own.state as never, own.options as never)
              : undefined,
          (own) => (own.options as Props).name,
        ),
    }),
    parts: {
      root: ((hooks) => command?.root(hooks) ?? hooks)(
        withRootOptions(
          groupRoot(Link, { groupField: true, scoped: false, labelableId: command?.labelableId }),
          rootTag,
        ),
      ),
      input: comboboxInput(prefix, rootTag),
      // With no input outside the popup the trigger is the Field's control.
      trigger: {
        options(host) {
          const control = host.firstElementChild
          const root = host.closest(rootTag)
          const outside = [...(root?.querySelectorAll(`${prefix}-input`) ?? [])].some(
            (input) => !input.closest(`${prefix}-positioner`),
          )
          if (!outside && control && !control.id) control.id = controlIdOf(host, rootTag) ?? ''
          return {}
        },
      },
      status: liveHooks,
      empty: emptyHooks,
      chip: keyedHooks,
      chipRemove: keyedHooks,
      row: keyedHooks,
      label: labelHooks((instance, id) =>
        (instance.api as unknown as { setLabelId(id: string | undefined): void }).setLabelId(id),
      ),
      item: itemHooks,
      itemIndicator: indicatorHooks(`${prefix}-item`),
      list: filteredList(`${prefix}-item`, `${prefix}-group`),
      group: groupHooks(`${prefix}-group-label`),
      value: valueHooks((state, options, instance) => {
        const value = kind.selected(state, options as never)
        const selection = mode(options)
        return {
          value: selection === 'none' ? kind.input(state, options as never) : value,
          multiple: selection === 'multiple',
          filled: hasComboboxValue(value, selection === 'multiple' ? 'multiple' : 'single'),
          itemToStringLabel: (instance.api as unknown as ComboboxRuntime).derived()
            .itemToStringLabel,
        }
      }),
      ...extra,
    },
  })
}

export interface UseComboboxFilterOptions extends GetFilterParameters {
  multiple?: boolean | undefined
  value?: any
}

/**
 * Matches items against a query with the locale-aware matchers, keeping a single selection's label
 * from filtering the list down to the selected item. The options can be a value or a getter.
 */
export function useComboboxFilter(
  options: UseComboboxFilterOptions | (() => UseComboboxFilterOptions) = {},
): Filter {
  const read = () => (typeof options === 'function' ? options() : options) ?? {}
  const collator = () => {
    const { multiple: _multiple, value: _value, ...collatorOptions } = read()
    return getFilter(collatorOptions)
  }
  return {
    contains(item: any, query: string, itemToString?: (item: any) => string) {
      const { multiple = false, value } = read()
      const coreFilter = collator()
      if (multiple) return createCollatorItemFilter(coreFilter, itemToString)(item, query)
      return createSingleSelectionCollatorFilter(coreFilter, itemToString, value)(item, query)
    },
    startsWith: (...args: Parameters<Filter['startsWith']>) => collator().startsWith(...args),
    endsWith: (...args: Parameters<Filter['endsWith']>) => collator().endsWith(...args),
  } as Filter
}

/** A collection for the root's `items` property: values and labels derived by `getValue` and `getLabel`. */
export function createComboboxItems<Item, Value>(
  data: readonly Item[] | readonly { items: readonly Item[] }[] | undefined,
  { getValue, getLabel }: { getValue: (item: Item) => Value; getLabel: (item: Item) => string },
) {
  return createItemCollection<Item, Value>(data as any, {
    getValue,
    getLabel,
    onDuplicateValue(derivedValue) {
      if (process.env.NODE_ENV !== 'production') {
        error(
          `Two items passed to createItems() derived the value ${String(derivedValue)}, so selection and label ` +
            'resolution cannot tell them apart: the first item wins the label and every item ' +
            'carrying the value renders as selected. Return a unique value from `getValue`.',
        )
      }
    },
  })
}
