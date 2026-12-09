<script lang="ts">
  import { BROWSER } from 'esm-env'
  import Part from '../internals/Part.svelte'
  import { usePart } from '../internals/primitive.svelte'

  // The inputs the calendar renders after its Root: they never animate in or out.
  let {
    name,
    slot,
    entry,
    type,
    defaultValue,
    ref,
  }: {
    name: string
    slot: string
    entry?: string | undefined
    type?: string | undefined
    defaultValue?: string | undefined
    ref?: ((element: HTMLElement | null) => void) | undefined
  } = $props()
  // svelte-ignore state_referenced_locally
  const part = usePart(
    name,
    slot,
    () => ({ key: entry }),
    // A form reset returns the input to its `value` attribute, which follows the value.
    () => ({
      ...(type !== undefined && { type }),
      ...(BROWSER && defaultValue !== undefined && { defaultValue }),
    }),
    { presence: false, ref },
  )
</script>

<Part {part} tag="input" />
