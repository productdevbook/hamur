<script lang="ts">
  import { NOOP } from '@hamur/ui-utils/empty'
  import { visuallyHiddenInput, visuallyHiddenInputPinned } from '@hamur/ui-utils/visuallyHidden'
  import { handleHiddenInputInvalid, styleToString } from '@hamur/ui-core'
  import type { AnyInstance } from '@hamur/ui-core/primitive/index'
  import { getTreeHiddenInputs, treeValueOf } from '@hamur/ui-dom/tree'
  import type { TreeApi, TreeOptions, TreeView } from '@hamur/ui-dom/tree'
  import Part from '../internals/Part.svelte'
  import { usePart, useSelect } from '../internals/primitive.svelte'
  import { toSvelteProps } from '../internals/render'
  import { assignRef, getHiddenInputType } from '../internals/valuePopup.svelte'
  import { fieldOf } from './treeParts.svelte'

  let {
    instance,
  }: {
    instance: AnyInstance
    uid?: string
    options?: () => Record<string, any>
    rest?: () => Record<string, any>
  } = $props()
  const api = instance.api as unknown as TreeApi
  const view = fieldOf(instance)
  const { validation } = view.field
  const read = <T,>(select: (state: TreeView, options: TreeOptions) => T) =>
    useSelect(instance, select)
  const value = read((state, options) => treeValueOf(state, options))
  const revision = read((state) => state.revision)
  const multiple = read((_, options) => options.multiple)
  const cascade = read((_, options) => options.cascade && options.multiple)
  const required = read((_, options) => options.required)
  const readOnly = read((_, options) => options.readOnly)
  const form = read((_, options) => options.form)
  const inputRef = read((_, options) => options.inputRef)
  const itemToStringValue = read((_, options) => options.itemToStringValue)
  const ownName = read((_, options) => options.name)
  const ownDisabled = read((_, options) => options.disabled)

  const disabled = $derived(Boolean(view.field.disabled) || Boolean(ownDisabled.value))
  const name = $derived(view.field.name ?? ownName.value)
  const hidden = $derived.by(() => {
    void revision.value
    return getTreeHiddenInputs({
      value: cascade.value ? api.controller.getFormValue() : value.value,
      multiple: Boolean(multiple.value),
      name,
      id: view.id,
      required: Boolean(required.value),
      itemToStringValue: itemToStringValue.value,
    })
  })
  const status = usePart('tree', 'status', () => ({}), () => ({}), { presence: false })

  function validationInput(node: HTMLInputElement) {
    view.input = node
    validation.inputRef.current = node
    assignRef(inputRef.value, node)
    return () => {
      view.input = null
      if (validation.inputRef.current === node) validation.inputRef.current = null
      assignRef(inputRef.value, null)
    }
  }

  const inputProps = $derived(
    toSvelteProps({
      ...validation.getValidationProps(disabled, {
        onFocus: () => api.controller.focusTabStop(),
        onInput: NOOP,
      }),
      ...hidden.input,
      form: form.value,
      type: getHiddenInputType(view.field.provided, name, undefined, Boolean(required.value), inputRef.value),
      disabled,
      readOnly: Boolean(readOnly.value),
      style: styleToString(
        (name ? visuallyHiddenInput : visuallyHiddenInputPinned) as Record<string, unknown>,
      ),
      onInvalid: handleHiddenInputInvalid,
      tabIndex: -1,
      'aria-hidden': true,
    }),
  )
</script>

<Part part={status} tag="div" /><input {...inputProps} {@attach validationInput} />{#each hidden.entries as entry (entry.key)}<input type="hidden" form={form.value} name={entry.name} value={entry.value} {disabled} />{/each}
