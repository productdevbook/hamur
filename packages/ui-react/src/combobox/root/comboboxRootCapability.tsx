'use client'
import * as React from 'react'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import { flattenLeafItems, isGroupedItems, stringifyAsValue } from '@hamur/ui-core'
import { ComboboxFieldLink } from '@hamur/ui-dom/combobox-primitive'
import type { ComboboxKind } from '@hamur/ui-dom/combobox-primitive'
import type { ComboboxRuntime } from '@hamur/ui-dom/popups/comboboxRuntime'
import { createVirtualizerHost, getVirtualizerValueKey } from '@hamur/ui-dom/virtualizer-host'
import { visuallyHiddenInput, visuallyHiddenInputPinned } from '@hamur/ui-utils/visuallyHidden'
import { useMergedRefs } from '@hamur/ui-utils/useMergedRefs'
import { holdWrites, memo, usePart, useSelect } from '../../internals/primitive'
import type { RootCapability } from '../../internals/primitive'
import { useFieldRootContext } from '../../internals/field-root-context/FieldRootContext'
import { useFormContext } from '../../internals/form-context/FormContext'
import { useLabelableContext } from '../../internals/labelable-provider/LabelableContext'
import { getHiddenInputType } from '../../internals/getHiddenInputType'
import { handleHiddenInputInvalid } from '../../internals/handleHiddenInputInvalid'
import { NOOP } from '../../internals/noop'
import { VirtualizerHostProvider } from '../../virtualizer/VirtualizerHostContext'

type Props = Record<string, any>

const runtimeOf = (instance: AnyInstance) => instance.api as unknown as ComboboxRuntime
const hostOf = memo((instance: AnyInstance) =>
  createVirtualizerHost({
    componentName: 'Combobox',
    itemAria: 'set',
    registry: runtimeOf(instance).virtualizer,
    getItemKey: (item: unknown, index: number) => getVirtualizerValueKey(item, index),
  }),
)
const filteredOf = (state: Props) => state.filteredItems as readonly any[]

/** The form's input of the root: the hidden input, which the Field validates. */
function HiddenInput(props: {
  instance: AnyInstance
  inputRef: Props['ref']
  type: string | undefined
  tag: 'input' | 'textarea'
}) {
  const { instance, inputRef, type, tag } = props
  const field = useFieldRootContext()
  const options = instance.options as Props
  const disabled = Boolean(field.disabled || options.disabled)
  const name = field.name ?? options.name
  const ref = useMergedRefs(inputRef, field.validation.inputRef)
  const own = {
    ...field.validation.getValidationProps(disabled, {
      onFocus: () => runtimeOf(instance).focusControl(),
    }),
    ...(tag === 'input' ? { type } : { onChange: NOOP }),
    ref,
    style: name ? visuallyHiddenInput : visuallyHiddenInputPinned,
    onInvalid: handleHiddenInputInvalid,
    suppressHydrationWarning: true,
  }
  return usePart(instance, 'hiddenInput', own, tag)
}

/**
 * The root of a combobox kind: its Field link (`ComboboxFieldLink`), the hidden inputs a form
 * reads, and the Virtualizer host its list shares.
 */
export function comboboxRootCapability(
  kind: ComboboxKind,
  hiddenTag: 'input' | 'textarea' = 'input',
): RootCapability {
  const linkOf = memo((instance: AnyInstance) => new ComboboxFieldLink(instance, kind))
  const selectedOf = (state: Props, options: Props) => kind.selected(state as never, options)
  const fieldValueOf = (state: Props, options: Props) =>
    kind.selectionMode(options) === 'none'
      ? kind.input(state as never, options)
      : kind.selected(state as never, options)
  return (instance, given, props) => {
    const options = given as Props
    const field = useFieldRootContext()
    const form = useFormContext()
    const labelable = useLabelableContext()
    const filteredItems = useSelect(instance, filteredOf)
    const selected = useSelect(instance, selectedOf)
    const fieldValue = useSelect(instance, fieldValueOf)
    const link = linkOf(instance)
    const input = { id: options.id, field, form, labelable, scope: undefined }
    holdWrites(instance, () => link.write(input as never))
    const disabled = Boolean(field.disabled || options.disabled)
    const name = field.name ?? options.name
    const { required = false, inputRef, autoComplete, form: formId, itemToStringValue } = options
    const virtualizerState = React.useMemo(() => {
      const grouped = isGroupedItems(filteredItems)
      return {
        collection: grouped ? flattenLeafItems<any>(filteredItems) : filteredItems,
        groups: grouped ? (filteredItems as any[]) : null,
        activeItem: null,
        columns: null,
      }
    }, [filteredItems])
    const multiple = kind.selectionMode(options) === 'multiple'
    const type = getHiddenInputType(
      field.setValidityData !== NOOP,
      name,
      autoComplete,
      required,
      inputRef,
    )
    const children = (
      <VirtualizerHostProvider host={hostOf(instance)} state={virtualizerState}>
        {props.children as React.ReactNode}
      </VirtualizerHostProvider>
    )
    const after = (
      <React.Fragment>
        <HiddenInput instance={instance} inputRef={inputRef} type={type} tag={hiddenTag} />
        {multiple &&
          name &&
          Array.isArray(selected) &&
          selected.map((entry) => {
            const serialized = stringifyAsValue(entry, itemToStringValue)
            return (
              <input
                key={serialized}
                type="hidden"
                form={formId}
                name={name}
                value={serialized}
                disabled={disabled}
              />
            )
          })}
      </React.Fragment>
    )
    return {
      props: { children },
      after,
      commit: () => link.sync(input as never),
      deps: [options.id, fieldValue, field, form, labelable, runtimeOf(instance).deferredVersion()],
    }
  }
}
