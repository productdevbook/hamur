<script lang="ts">
  import { untrack } from 'svelte'
  import { NOOP } from '@hamur/ui-utils/empty'
  import { visuallyHiddenInput, visuallyHiddenInputPinned } from '@hamur/ui-utils/visuallyHidden'
  import { handleHiddenInputInvalid, styleToString } from '@hamur/ui-core'
  import type { AnyInstance } from '@hamur/ui-core/primitive/index'
  import { getListboxHiddenInputs, listboxValueOf } from '@hamur/ui-dom/listbox'
  import type { ListboxApi } from '@hamur/ui-dom/listbox'
  import { useFieldContext } from '../internals/internals.svelte'
  import { useSelect } from '../internals/primitive.svelte'
  import { toSvelteProps } from '../internals/render'
  import { assignRef, getHiddenInputType } from '../internals/valuePopup.svelte'

  // The hidden inputs a form reads: the nameless one that carries a single value or the native
  // `required` validation, and one `<input type="hidden">` per selected value of a multiple list.
  let {
    instance,
    uid,
    options,
    rest,
  }: {
    instance: AnyInstance
    uid: string
    options: () => Record<string, any>
    rest: () => Record<string | symbol, any>
  } = $props()

  const field = useFieldContext()
  const { validation } = field
  // svelte-ignore state_referenced_locally
  const value = useSelect(instance, listboxValueOf)
  // svelte-ignore state_referenced_locally
  const api = instance.api as unknown as ListboxApi

  const disabled = $derived(Boolean(field.disabled) || Boolean(options().disabled))
  const name = $derived<string | undefined>(field.name ?? options().name)
  const hidden = $derived(
    getListboxHiddenInputs({
      value: value.value,
      multiple: Boolean(options().multiple),
      name,
      id: (rest().id as string | undefined) ?? `base-ui-${uid}`,
      required: Boolean(options().required),
      itemToStringValue: options().itemToStringValue,
    }),
  )

  function hiddenInputAttachment(node: HTMLInputElement) {
    validation.inputRef.current = node
    untrack(() => assignRef(options().inputRef, node))
    return () => {
      if (validation.inputRef.current === node) {
        validation.inputRef.current = null
      }
      untrack(() => assignRef(options().inputRef, null))
    }
  }

  const hiddenInputProps = $derived(
    toSvelteProps({
      ...validation.getValidationProps(disabled, {
        onFocus: () => api.focusTabStop(),
        onInput: NOOP,
      }),
      ...hidden.input,
      form: options().form,
      type: getHiddenInputType(
        field.provided,
        name,
        undefined,
        Boolean(options().required),
        options().inputRef,
      ),
      disabled,
      readOnly: Boolean(options().readOnly),
      style: styleToString(
        (name ? visuallyHiddenInput : visuallyHiddenInputPinned) as Record<string, unknown>,
      ),
      onInvalid: handleHiddenInputInvalid,
      tabIndex: -1,
      'aria-hidden': true,
    }),
  )
</script>

<input {...hiddenInputProps} {@attach hiddenInputAttachment} /><!--
-->{#each hidden.entries as entry (entry.key)}
  <input type="hidden" form={options().form} name={entry.name} value={entry.value} {disabled} />
{/each}
