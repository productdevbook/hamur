<script lang="ts">
  import { untrack } from 'svelte'
  import { textarea } from '../textarea-autosize/textareaRender.svelte'
  import Part from '../internals/Part.svelte'
  import {
    useBaseUiId,
    useFieldContext,
    useIdScope,
    useLabelableContext,
  } from '../internals/internals.svelte'
  import { requireRoot } from '../internals/options.svelte'
  import { usePart, useSelect } from '../internals/primitive.svelte'
  import { assignRef } from '../internals/valuePopup.svelte'
  import { useMentionInputInputRef } from './mentionInputParts.svelte'
  import type { MentionInputInputProps } from './types'

  /**
   * The text field the mentions are typed into, on the Combobox store's reference props. Renders a
   * `<textarea>`, or a single-line `<input>` through `render`.
   */
  let {
    id,
    disabled,
    ref = $bindable(null),
    ...rest
  }: MentionInputInputProps & { ref?: HTMLTextAreaElement | HTMLInputElement | null | undefined } =
    $props()
  const uid = $props.id()
  useIdScope(uid)
  const instance = requireRoot('combobox')
  const field = useFieldContext()
  const labelable = useLabelableContext()
  const inputRef = useMentionInputInputRef()
  const idOption = useSelect(instance, (_, options) => options.id as string | undefined)
  const disabledOption = useSelect(instance, (_, options) => Boolean(options.disabled))
  const inputId = useBaseUiId(() => id ?? idOption.value)
  const locked = $derived(Boolean(field.disabled) || disabledOption.value || Boolean(disabled))
  const part = usePart(
    'combobox',
    'input',
    () => ({ disabled, fieldLabelId: labelable.labelId }),
    () => ({
      ...field.validation.getValidationProps(locked, { ...rest, id: inputId.value }),
      render: rest.render ?? textarea,
    }),
    {
      ref: (node) => {
        ref = node as typeof ref
        untrack(() => assignRef(inputRef(), node))
      },
    },
  )
</script>

<Part {part} tag="textarea" />
