<script lang="ts">
  import { visuallyHiddenInput, visuallyHiddenInputPinned } from '@hamur/ui-utils/visuallyHidden'
  import { handleHiddenInputInvalid, styleToString } from '@hamur/ui-core'
  import type { AnyInstance } from '@hamur/ui-core/primitive/index'
  import type { ComboboxRuntime } from '@hamur/ui-dom/popups/comboboxRuntime'
  import Part from '../internals/Part.svelte'
  import { useFieldContext } from '../internals/internals.svelte'
  import { usePart } from '../internals/primitive.svelte'
  import { toSvelteProps } from '../internals/render'

  // The form's control, a textarea so that line breaks reach the form, and the status regions.
  let {
    instance,
    options,
  }: { instance: AnyInstance; uid: string; options: () => Record<string, any> } = $props()

  const field = useFieldContext()
  const { validation } = field
  // svelte-ignore state_referenced_locally
  const api = instance.api as unknown as ComboboxRuntime
  const disabled = $derived(Boolean(field.disabled) || Boolean(options().disabled))
  const name = $derived<string | undefined>(field.name ?? options().name)

  const hidden = usePart(
    'combobox',
    'hiddenInput',
    () => ({}),
    () =>
      toSvelteProps({
        ...validation.getValidationProps(disabled, { onFocus: () => api.focusControl() }),
        style: styleToString(
          (name ? visuallyHiddenInput : visuallyHiddenInputPinned) as Record<string, unknown>,
        ),
        onInvalid: handleHiddenInputInvalid,
        render: textarea,
      }),
    {
      presence: false,
      raw: true,
      ref(node) {
        validation.inputRef.current = node as HTMLInputElement | null
      },
    },
  )
  const status = usePart('combobox', 'status', () => ({}), () => ({}), { presence: false })
  const tokenStatus = usePart('combobox', 'tokenStatus', () => ({}), () => ({}), {
    presence: false,
  })
</script>

<!-- A `textarea` of its own: the server writes only a `value` outside the spread as the text. -->
{#snippet textarea({ children: _, value, defaultValue, ...props }: Record<string, any>)}<textarea
    {...props}
    value={value ?? defaultValue}
  ></textarea>{/snippet}

<Part part={hidden} tag="textarea" /><Part part={status} tag="div" /><Part
  part={tokenStatus}
  tag="div"
/>
