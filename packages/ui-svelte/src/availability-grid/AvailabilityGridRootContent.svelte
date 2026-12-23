<script lang="ts">
  import type { Snippet } from 'svelte'
  import HiddenInput from '../internals/HiddenInput.svelte'
  import { useFieldContext } from '../internals/internals.svelte'
  import Part from '../internals/Part.svelte'
  import { usePart } from '../internals/primitive.svelte'

  let { children }: { children?: Snippet | undefined } = $props()
  const { validation } = useFieldContext()
  const validationInput = (node: HTMLElement | null) => {
    validation.inputRef.current = node as HTMLInputElement | null
  }
  // The controller writes the status text.
  const status = usePart(
    'availability-grid',
    'status',
    () => ({}),
    () => ({}),
    { presence: false },
  )
</script>

{@render children?.()}<HiddenInput name="availability-grid" slot="hiddenInput" ref={validationInput} /><Part part={status} tag="div" />
