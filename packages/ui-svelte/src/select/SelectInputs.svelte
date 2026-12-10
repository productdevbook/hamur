<script lang="ts">
  import { untrack } from 'svelte'
  import { visuallyHiddenInput, visuallyHiddenInputPinned } from '@hamur/ui-utils/visuallyHidden'
  import {
    getSerializedSelectValue,
    handleHiddenInputInvalid,
    hasSelectedValue,
    stringifyAsValue,
    styleToString,
  } from '@hamur/ui-core'
  import type { AnyInstance } from '@hamur/ui-core/primitive/index'
  import type { SelectRuntime } from '@hamur/ui-dom/popups/selectRuntime'
  import { selectValueOf } from '@hamur/ui-dom/select'
  import { useFieldContext } from '../internals/internals.svelte'
  import { useSelect } from '../internals/primitive.svelte'
  import { toSvelteProps } from '../internals/render'
  import { assignRef, getHiddenInputType } from '../internals/valuePopup.svelte'
  import { useSelectIds } from './selectParts.svelte'

  // The hidden inputs a form reads and a browser fills: the one that carries a single value (or the
  // native `required` validation), and one `<input type="hidden">` per value of a multiple select.
  let {
    instance,
    options,
  }: {
    instance: AnyInstance
    uid: string
    options: () => Record<string, any>
  } = $props()

  const field = useFieldContext()
  const { validation } = field
  const ids = useSelectIds()
  // svelte-ignore state_referenced_locally
  const value = useSelect(instance, selectValueOf)
  // svelte-ignore state_referenced_locally
  const api = instance.api as unknown as SelectRuntime

  const disabled = $derived(Boolean(field.disabled) || Boolean(options().disabled))
  const name = $derived<string | undefined>(field.name ?? options().name)
  const multiple = $derived(Boolean(options().multiple))
  const serialized = $derived(
    getSerializedSelectValue(value.value, multiple, options().itemToStringValue),
  )
  const filled = $derived(
    hasSelectedValue(value.value, multiple ? 'multiple' : 'single', options().itemToStringValue),
  )
  const entries = $derived(
    multiple && name && Array.isArray(value.value)
      ? value.value.map((entry: unknown) => stringifyAsValue(entry, options().itemToStringValue))
      : [],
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
        onFocus: () => api.focusTrigger(),
        // Handle browser autofill. React's `onChange` of a text input is the `input` event.
        onInput(event: Event) {
          const input = event.currentTarget as HTMLInputElement
          // A controlled input shows the value the select holds again once its handler ran, so
          // an autofilled text that is ignored or matches no item does not stay in the input.
          queueMicrotask(() => {
            const expected = untrack(() => serialized)
            if (input.value !== expected) input.value = expected
          })
          if (event.defaultPrevented || disabled || options().readOnly) return
          api.autofill(input.value, event)
        },
      }),
      id: multiple || name == null ? `${ids.id}-hidden-input` : undefined,
      form: options().form,
      name: multiple ? undefined : name,
      type: getHiddenInputType(
        field.provided,
        name,
        options().autoComplete,
        Boolean(options().required),
        options().inputRef,
      ),
      autoComplete: options().autoComplete,
      value: serialized,
      disabled,
      required: Boolean(options().required) && !(multiple && filled),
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
-->{#each entries as entry (entry)}
  <input type="hidden" form={options().form} {name} value={entry} {disabled} />
{/each}
