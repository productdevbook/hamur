<script lang="ts">
  import Part from '../internals/Part.svelte'
  import { useFieldContext } from '../internals/internals.svelte'
  import { usePart } from '../internals/primitive.svelte'
  import { assignRef } from '../internals/valuePopup.svelte'

  /** The native input that carries the value and its validity: the Field validates it. */
  let { inputRef }: { inputRef?: any } = $props()

  const { validation } = useFieldContext()
  const part = usePart(
    'week-picker',
    'hiddenInput',
    () => ({}),
    () => ({}),
    {
      presence: false,
      ref(node) {
        validation.inputRef.current = node as HTMLInputElement | null
        assignRef(inputRef, node)
      },
    },
  )
</script>

<Part {part} tag="input" />
