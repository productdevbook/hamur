<script lang="ts">
  import type { Snippet } from 'svelte'
  import { NOOP } from '@hamur/ui-utils/empty'
  import { visuallyHiddenInput, visuallyHiddenInputPinned } from '@hamur/ui-utils/visuallyHidden'
  import { handleHiddenInputInvalid, styleToString } from '@hamur/ui-core'
  import { getListboxHiddenInputs } from '@hamur/ui-dom'
  import type { TransferListApi, TransferListView } from '@hamur/ui-dom/transfer-list-primitive'
  import Part from '../internals/Part.svelte'
  import { useInstance, usePart, useSelect } from '../internals/primitive.svelte'
  import { toSvelteProps } from '../internals/render'
  import { assignRef, getHiddenInputType } from '../internals/valuePopup.svelte'
  import { fieldOf } from './transferListParts.svelte'

  let { children }: { children?: Snippet | undefined } = $props()
  const instance = useInstance('transfer-list')!
  const api = instance.api as unknown as TransferListApi
  const view = fieldOf(instance)
  const { validation } = view.field
  const value = useSelect(instance, (state: TransferListView) => state.value)
  const form = useSelect(instance, (_, options) => options.form as string | undefined)
  const own = useSelect(instance, (_, options) => options.name as string | undefined)
  const ownDisabled = useSelect(instance, (_, options) => Boolean(options.disabled))
  const readOnly = useSelect(instance, (_, options) => Boolean(options.readOnly))
  const required = useSelect(instance, (_, options) => Boolean(options.required))
  const inputRef = useSelect(instance, (_, options) => options.inputRef)
  const toValue = useSelect(
    instance,
    (_, options) => options.itemToStringValue as ((item: unknown) => string) | undefined,
  )

  const disabled = $derived(Boolean(view.field.disabled) || ownDisabled.value)
  const name = $derived(view.field.name ?? own.value)
  const hidden = $derived(
    getListboxHiddenInputs({
      value: value.value,
      multiple: true,
      name,
      id: view.id,
      required: required.value,
      itemToStringValue: toValue.value ?? String,
    }),
  )

  const status = usePart('transfer-list', 'status', () => ({}), () => ({}), { presence: false })

  function validationInput(node: HTMLInputElement) {
    validation.inputRef.current = node
    assignRef(inputRef.value as never, node)
    return () => {
      if (validation.inputRef.current === node) validation.inputRef.current = null
      assignRef(inputRef.value as never, null)
    }
  }

  const inputProps = $derived(
    toSvelteProps({
      ...validation.getValidationProps(disabled, {
        onFocus: () => api.focusSourceTabStop(),
        onInput: NOOP,
      }),
      ...hidden.input,
      form: form.value,
      type: getHiddenInputType(view.field.provided, name, undefined, required.value, inputRef.value as never),
      disabled,
      readOnly: readOnly.value,
      style: styleToString(
        (name ? visuallyHiddenInput : visuallyHiddenInputPinned) as Record<string, unknown>,
      ),
      onInvalid: handleHiddenInputInvalid,
      tabIndex: -1,
      'aria-hidden': true,
    }),
  )
</script>

{@render children?.()}{#each hidden.entries as entry, index (`${index}:${entry.key}`)}<input type="hidden" form={form.value} name={entry.name} value={entry.value} {disabled} />{/each}<input {...inputProps} {@attach validationInput} /><Part part={status} tag="div" />
