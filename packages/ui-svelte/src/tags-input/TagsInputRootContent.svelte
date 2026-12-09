<script lang="ts">
  import type { Snippet } from 'svelte'
  import HiddenInput from '../internals/HiddenInput.svelte'
  import { useFieldContext } from '../internals/internals.svelte'
  import { useInstance, useSelect } from '../internals/primitive.svelte'
  import TagsInputNameInput from './TagsInputNameInput.svelte'

  let { children }: { children?: Snippet | undefined } = $props()
  const { validation } = useFieldContext()
  const value = useSelect(useInstance('tags-input')!, (state) => state.value as readonly string[])
  const validationInput = (node: HTMLElement | null) => {
    validation.inputRef.current = node as HTMLInputElement | null
  }
</script>

{@render children?.()}<HiddenInput
  name="tags-input"
  slot="hiddenInput"
  ref={validationInput}
/>{#each value.value as _, index (index)}<TagsInputNameInput {index} />{/each}
