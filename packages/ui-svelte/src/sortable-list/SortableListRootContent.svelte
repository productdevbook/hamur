<script lang="ts">
  import type { Snippet } from 'svelte'
  import { NOOP } from '@hamur/ui-utils/empty'
  import { visuallyHiddenInput, visuallyHiddenInputPinned } from '@hamur/ui-utils/visuallyHidden'
  import { handleHiddenInputInvalid, styleToString } from '@hamur/ui-core'
  import { getListboxHiddenInputs } from '@hamur/ui-dom'
  import { getSortableListInstructions } from '@hamur/ui-dom/sortable-list'
  import type { SortableListApi } from '@hamur/ui-dom/sortable-list'
  import Part from '../internals/Part.svelte'
  import { usePart, useInstance, useSelect } from '../internals/primitive.svelte'
  import { toSvelteProps } from '../internals/render'
  import { getHiddenInputType } from '../internals/valuePopup.svelte'
  import { fieldOf } from './sortableListParts.svelte'

  let { children }: { children?: Snippet | undefined } = $props()
  const instance = useInstance('sortable-list')!
  const api = instance.api as unknown as SortableListApi
  const view = fieldOf(instance)
  const { validation } = view.field
  const value = useSelect(instance, (state) => state.value as readonly unknown[])
  const text = useSelect(instance, (_, options) => getSortableListInstructions(options))
  const form = useSelect(instance, (_, options) => options.form as string | undefined)
  const own = useSelect(instance, (_, options) => options.name as string | undefined)
  const ownDisabled = useSelect(instance, (_, options) => Boolean(options.disabled))
  const readOnly = useSelect(instance, (_, options) => Boolean(options.readOnly))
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
      required: false,
      itemToStringValue: toValue.value ?? String,
    }),
  )

  const instructions = usePart('sortable-list', 'instructions', () => ({}), () => ({ children: label }))
  const status = usePart('sortable-list', 'status', () => ({}), () => ({}), { presence: false })

  function validationInput(node: HTMLInputElement) {
    validation.inputRef.current = node
    return () => {
      if (validation.inputRef.current === node) validation.inputRef.current = null
    }
  }

  const inputProps = $derived(
    toSvelteProps({
      ...validation.getValidationProps(disabled, {
        onFocus: () => api.focusFirstHandle(),
        onInput: NOOP,
      }),
      ...hidden.input,
      form: form.value,
      type: getHiddenInputType(view.field.provided, name, undefined, false, undefined),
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

{#snippet label()}{text.value}{/snippet}

{@render children?.()}<Part part={instructions} tag="span" /><Part part={status} tag="div" />{#each hidden.entries as entry, index (`${index}:${entry.key}`)}<input type="hidden" form={form.value} name={entry.name} value={entry.value} {disabled} />{/each}<input {...inputProps} {@attach validationInput} />
