import { h, onMounted, onUpdated } from 'vue'
import type { ComputedRef, VNode } from 'vue'
import {
  flattenLeafItems,
  handleHiddenInputInvalid,
  isGroupedItems,
  stringifyAsValue,
  styleToString,
} from '@hamur/ui-core'
import { ComboboxFieldLink, comboboxKind } from '@hamur/ui-dom/combobox-primitive'
import type { ComboboxKind } from '@hamur/ui-dom/combobox-primitive'
import { autocompleteKind } from '@hamur/ui-dom/autocomplete'
import type { ComboboxRuntime } from '@hamur/ui-dom/popups/comboboxRuntime'
import { createVirtualizerHost, getVirtualizerValueKey } from '@hamur/ui-dom/virtualizer-host'
import { visuallyHiddenInput, visuallyHiddenInputPinned } from '@hamur/ui-utils/visuallyHidden'
import { useFieldContext, useFormContext, useLabelableContext, useLabelableId } from '../internals'
import { usePart } from '../primitive'
import type { RootCapability } from '../primitive'
import { formControl, heldValue, toFieldLike, toLabelableLike, useSelect } from '../primitive-form'
import { toVueProps } from '../useRender'
import { getHiddenInputType } from '../valuePopup'
import { provideVirtualizerHost } from '../virtualizer/host'

type Props = Record<string, any>

const ids = new WeakMap<object, ComputedRef<string>>()

/**
 * The root of a combobox kind: its id and name (the Field's wins), its Field link, the hidden
 * inputs a form reads and the Virtualizer host its list shares with a `Virtualizer`.
 */
export function comboboxRoot(
  kind: ComboboxKind,
  hiddenRef = true,
  hiddenTag: 'input' | 'textarea' = 'input',
): RootCapability {
  const holds = (kind.selectionMode({}) === 'none' ? ['value'] : ['inputValue']).map((key) =>
    heldValue(key),
  )
  return {
    props: { inputRef: formControl.props.inputRef },
    outside:
      'Base UI: ComboboxRootContext is missing. Combobox parts must be placed within <Combobox.Root>.',
    before(props, attrs, changes) {
      const field = useFieldContext()
      const id = useLabelableId({ id: () => props.id as string | undefined }) as ComputedRef<string>
      ids.set(props, id)
      const held = holds.map((hold) => hold.before(props, attrs, changes))
      return () => ({
        id: id.value,
        name: field.name.value ?? props.name,
        ...Object.assign({}, ...held.map((read) => read())),
      })
    },
    setup(instance, props, _attrs, _expose, sync) {
      for (const hold of holds) hold.sync(props, sync)
      const field = useFieldContext()
      const form = useFormContext()
      const labelable = useLabelableContext()
      const id = ids.get(props)!
      const api = () => instance.api as unknown as ComboboxRuntime
      const mode = (options: Props) => kind.selectionMode(options)
      const selected = useSelect(instance, (view) => kind.selected(view.state, view.options))
      const fieldValue = useSelect(instance, (view) =>
        mode(view.options) === 'none'
          ? kind.input(view.state, view.options)
          : kind.selected(view.state, view.options),
      )
      const filteredItems = useSelect(
        instance,
        (view) => view.state.filteredItems as readonly any[],
      )
      // The runtime keeps the input's text, which the server's markup carries.
      void api()
      const link = new ComboboxFieldLink(instance, kind)
      const fieldLike = toFieldLike(field)
      const labelableLike = toLabelableLike(labelable)
      provideVirtualizerHost(
        createVirtualizerHost({
          componentName: 'Combobox',
          itemAria: 'set',
          registry: api().virtualizer,
          getItemKey: (item: unknown, index: number) => getVirtualizerValueKey(item, index),
        }),
        () => {
          const items = filteredItems.value
          const grouped = isGroupedItems(items as any)
          return {
            collection: grouped ? flattenLeafItems<any>(items as any) : items,
            groups: grouped ? (items as any[]) : null,
            activeItem: null,
            columns: null,
          }
        },
      )
      let latest: Parameters<ComboboxFieldLink['write']>[0] | undefined
      const commit = () => {
        if (latest) link.sync(latest)
      }
      onMounted(commit)
      onUpdated(commit)
      const { validation } = field
      const setHiddenInput = (element: Element | undefined) => {
        const input = (element as HTMLInputElement | undefined) ?? null
        validation.inputRef.current = input
        const ref = hiddenRef ? (props.inputRef as any) : undefined
        if (typeof ref === 'function') ref(input)
        else if (ref) ref.current = input
      }
      const hidden = usePart(instance, 'hiddenInput', hiddenTag, setHiddenInput)
      return {
        attrs(rest) {
          void fieldValue.value
          latest = {
            id: id.value,
            field: fieldLike as never,
            form,
            labelable: labelableLike,
            scope: undefined,
            disabled: Boolean(props.disabled),
          } as never
          link.write(latest!)
          return rest
        },
        after() {
          const options = props as Props
          const multiple = mode(options) === 'multiple'
          const disabled = Boolean(field.disabled.value || options.disabled)
          const name = (field.name.value ?? options.name) as string | undefined
          const required = Boolean(options.required)
          const { onChange: _change, ...rest } = toVueProps(
            field.validation.getValidationProps(disabled, {
              onFocus: () => api().focusControl(),
            }),
          )
          const nodes: (VNode | null)[] = [
            hidden(
              {
                style: styleToString(
                  (name ? visuallyHiddenInput : visuallyHiddenInputPinned) as Record<
                    string,
                    unknown
                  >,
                ),
              },
              {
                ...rest,
                ...(hiddenTag === 'input' && {
                  type: getHiddenInputType(
                    field.provided,
                    name,
                    options.autoComplete,
                    required,
                    hiddenRef ? props.inputRef : undefined,
                  ),
                }),
                onInvalid: handleHiddenInputInvalid,
              },
            ),
          ]
          const current = selected.value
          if (multiple && name && Array.isArray(current)) {
            for (const entry of current) {
              const text = stringifyAsValue(entry, options.itemToStringValue)
              nodes.push(
                h('input', {
                  key: text,
                  type: 'hidden',
                  form: options.form,
                  name,
                  value: text,
                  disabled,
                }),
              )
            }
          }
          return nodes
        },
      }
    },
  }
}

/** Combobox's root: `inputRef` is the hidden input's. */
export const comboboxRootCapability: RootCapability = {
  ...comboboxRoot(comboboxKind),
  props: { inputRef: formControl.props.inputRef },
}

/** Autocomplete's root, over the same hidden input. */
export const autocompleteRootCapability: RootCapability = {
  ...comboboxRoot(autocompleteKind),
  props: { inputRef: formControl.props.inputRef },
}
