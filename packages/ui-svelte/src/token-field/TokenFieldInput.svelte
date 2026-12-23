<script lang="ts">
  import { untrack } from 'svelte'
  import { getTokenFieldHTML, getTokenFieldRootState } from '@hamur/ui-dom/token-field'
  import Part from '../internals/Part.svelte'
  import {
    useBaseUiId,
    useFieldContext,
    useIdScope,
    useLabelableContext,
  } from '../internals/internals.svelte'
  import { requireRoot } from '../internals/options.svelte'
  import { usePart, useSelect } from '../internals/primitive.svelte'
  import type { TokenFieldInputProps } from './types'

  /** The editing host of the text and the tokens. Renders a `<div>`. */
  let {
    id,
    disabled,
    ref = $bindable(null),
    ...rest
  }: TokenFieldInputProps & { ref?: HTMLElement | null | undefined } = $props()
  const uid = $props.id()
  useIdScope(uid)
  const instance = requireRoot('combobox')
  const field = useFieldContext()
  const labelable = useLabelableContext()
  const idOption = useSelect(instance, (_, options) => options.id as string | undefined)
  const disabledOption = useSelect(instance, (_, options) => Boolean(options.disabled))
  const inputId = useBaseUiId(() => id ?? idOption.value)
  const locked = $derived(Boolean(field.disabled) || disabledOption.value || Boolean(disabled))
  // Made once: the controller patches the content from then on.
  const html = untrack(() =>
    getTokenFieldHTML(
      getTokenFieldRootState(instance.state as never, instance.options as never).value,
      (instance.options as { getTokenProps?: Parameters<typeof getTokenFieldHTML>[1] })
        .getTokenProps,
    ),
  )
  const part = usePart(
    'combobox',
    'input',
    () => ({ disabled, fieldLabelId: labelable.labelId }),
    () => ({
      ...field.validation.getValidationProps(locked, { ...rest, id: inputId.value }),
      children: content,
    }),
    { ref: (node) => (ref = node as typeof ref) },
  )
</script>

{#snippet content()}{@html html}{/snippet}

<Part {part} tag="div" />
