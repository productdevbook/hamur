<script lang="ts">
  import { untrack } from 'svelte'
  import { visuallyHiddenInput, visuallyHiddenInputPinned } from '@hamur/ui-utils/visuallyHidden'
  import { handleHiddenInputInvalid, stringifyAsValue, styleToString } from '@hamur/ui-core'
  import type { AnyInstance } from '@hamur/ui-core/primitive/index'
  import { comboboxKind } from '@hamur/ui-dom/combobox-primitive'
  import type { ComboboxRuntime } from '@hamur/ui-dom/popups/comboboxRuntime'
  import { autocompleteKind } from '@hamur/ui-dom/autocomplete'
  import Part from '../internals/Part.svelte'
  import { useFieldContext } from '../internals/internals.svelte'
  import { usePart, useSelect } from '../internals/primitive.svelte'
  import { toSvelteProps } from '../internals/render'
  import { assignRef, getHiddenInputType } from '../internals/valuePopup.svelte'

  // The hidden inputs a form reads and a browser fills: the one that carries a single value (or the
  // native `required` validation), and one `<input type="hidden">` per value of a multiple combobox.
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
  // svelte-ignore state_referenced_locally
  const kind = instance.primitive.name === 'combobox' ? comboboxKind : autocompleteKind
  // svelte-ignore state_referenced_locally
  const api = instance.api as unknown as ComboboxRuntime
  // svelte-ignore state_referenced_locally
  const selected = useSelect(instance, (state, current) => kind.selected(state, current))

  const disabled = $derived(Boolean(field.disabled) || Boolean(options().disabled))
  const name = $derived<string | undefined>(field.name ?? options().name)
  const multiple = $derived(kind.selectionMode(options()) === 'multiple')
  const entries = $derived(
    multiple && name && Array.isArray(selected.value)
      ? selected.value.map((entry: unknown) => stringifyAsValue(entry, options().itemToStringValue))
      : [],
  )

  const part = usePart(
    'combobox',
    'hiddenInput',
    () => ({}),
    () =>
      toSvelteProps({
        ...validation.getValidationProps(disabled, { onFocus: () => api.focusControl() }),
        type: getHiddenInputType(
          field.provided,
          name,
          options().autoComplete,
          Boolean(options().required),
          options().inputRef,
        ),
        style: styleToString(
          (name ? visuallyHiddenInput : visuallyHiddenInputPinned) as Record<string, unknown>,
        ),
        onInvalid: handleHiddenInputInvalid,
      }),
    {
      presence: false,
      raw: true,
      ref(node) {
        validation.inputRef.current = node as HTMLInputElement | null
        untrack(() => assignRef(options().inputRef, node as HTMLInputElement | null))
      },
    },
  )
</script>

<Part {part} tag="input" /><!--
-->{#each entries as entry (entry)}
  <input type="hidden" form={options().form} {name} value={entry} {disabled} />
{/each}
