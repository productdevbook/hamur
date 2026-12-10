<script lang="ts">
  import type { Snippet } from 'svelte'
  import HiddenInput from '../internals/HiddenInput.svelte'
  import { useFieldContext } from '../internals/internals.svelte'

  let { children }: { children?: Snippet | undefined } = $props()
  const { validation } = useFieldContext()
  const validationInput = (node: HTMLElement | null) => {
    validation.inputRef.current = node as HTMLInputElement | null
  }
</script>

{@render children?.()}<HiddenInput
  name="editable"
  slot="hiddenInput"
  ref={validationInput}
/><HiddenInput name="editable" slot="nameInput" />
